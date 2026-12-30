"""FastAPI entrypoint: the ACAF WebSocket bridge, health checks, shutdown.

Endpoints:

  * `GET  /healthz` -- liveness. Always cheap, always 200 while the process
    is up. Render's health check points here.
  * `GET  /readyz`  -- readiness. Reports whether the configured providers are
    usable and how many calls are live. Returns 503 when not ready, so a
    rolling deploy does not send traffic to an instance whose configuration
    is broken.
  * `WS   /stream`  -- the ACAF bridge. One call per connection.
  * `WS   /monitor/{session_id}` -- live audio monitoring for the app's
    authenticated user: a copy of both directions of one call, for the
    browser's listen-in control. Requires a short-lived HMAC token minted by
    the app's own API (same shared secret as the bridge); the browser never
    holds the secret, and a token from one call cannot listen to another.

**The `/stream` bridge must never be exposed to a browser.** It is the
process that holds the provider keys, and the bridge secret is the only thing
keeping an arbitrary internet client from opening sessions and spending
credit. It is reached by the carrier relays only, over Render's private
networking (`*.internal`) where available. `/healthz` and `/readyz` are the
only unauthenticated endpoints and neither exposes a secret. `/monitor` IS
browser-facing by design but is useless without a valid per-call token and
carries audio copies only — it can never inject into a call.

Audio never passes through Vercel. The path is:

    Telegram <-> MadelineProto (PHP, mp-relay) <-> [ACAF] <-> this service

Vercel only ever issues the control-plane HTTP request that starts a call.
"""

from __future__ import annotations

import asyncio
import contextlib
import signal
import time
from typing import Any, AsyncIterator

from fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import JSONResponse
from loguru import logger

from app.config import ConfigError, Settings, load_settings
from app.logging_setup import configure_logging
from app.persona import validate_voice_configuration
from app.protocol import ProtocolError
from app.session import CapacityError, SessionRegistry
from app.transport import AcafBridge

SERVICE_NAME = "audio-call-assistant"
SERVICE_VERSION = "1.0.0"


class ServiceState:
    """Process-wide state, created once and shared by the endpoints."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.registry = SessionRegistry()
        self.started_at = time.monotonic()
        self.shutting_down = False
        self.active_bridges: set[AcafBridge] = set()
        self._readiness = validate_voice_configuration(settings)

    @property
    def readiness(self) -> dict[str, Any]:
        return self._readiness

    def liveness(self) -> dict[str, Any]:
        return {
            "status": "ok",
            "service": SERVICE_NAME,
            "version": SERVICE_VERSION,
            "uptimeSecs": round(time.monotonic() - self.started_at, 1),
            "mockMode": self.settings.mock_mode,
        }

    def readiness_report(self) -> tuple[dict[str, Any], int]:
        """Readiness body and HTTP status."""
        if self.shutting_down:
            return {"status": "draining", "ready": False}, 503
        if not self._readiness["ok"]:
            return {
                "status": "misconfigured",
                "ready": False,
                "problems": self._readiness["problems"],
            }, 503
        body = {
            "status": "ready",
            "ready": True,
            "providers": self._readiness["providers"],
            "sessions": self.registry.snapshot(),
        }
        return body, 200

    async def shutdown(self) -> None:
        """Graceful shutdown: end every call cleanly before the process exits.

        Render sends SIGTERM on deploy. Without this, in-flight calls are cut
        mid-sentence with no message to the carrier, and their upstream
        provider sockets are abandoned rather than closed.
        """
        if self.shutting_down:
            return
        self.shutting_down = True
        logger.info(
            "shutdown requested",
            extra={
                "activeBridges": len(self.active_bridges),
                "liveSessions": len(self.registry),
            },
        )

        bridges = list(self.active_bridges)
        if bridges:
            await asyncio.gather(
                *(bridge.close("shutdown") for bridge in bridges),
                return_exceptions=True,
            )
        await self.registry.stop_all("shutdown")
        logger.info("shutdown complete")


def create_app(settings: Settings | None = None) -> FastAPI:
    """Build the FastAPI application.

    Takes settings as an argument so tests can inject a mock-mode config
    without touching the environment.
    """
    settings = settings or load_settings()

    configure_logging(
        level="DEBUG" if settings.mock_mode else "INFO",
        secrets=settings.secret_values(),
    )
    logger.info(
        "starting audio-call assistant", extra={"config": settings.redacted_summary()}
    )

    state = ServiceState(settings)

    @contextlib.asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        # Supervisor: reaps idle/expired sessions on a timer. This is what
        # stops a dropped mobile connection from leaving a session -- and its
        # provider connections -- alive forever.
        reaper = asyncio.create_task(_reaper_loop(state))
        # Warm in the background so the port opens at once (Render's health
        # check) while models and libraries load before the first call.
        from app.prewarm import prewarm

        warm = asyncio.create_task(prewarm(settings.mock_mode))
        try:
            yield
        finally:
            reaper.cancel()
            warm.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await reaper
            with contextlib.suppress(asyncio.CancelledError):
                await warm
            await state.shutdown()

    app = FastAPI(
        title="Audio Call Assistant",
        version=SERVICE_VERSION,
        lifespan=lifespan,
        # Docs off by default: this service is internal, and the OpenAPI page
        # would advertise the bridge's shape to anyone who could reach it.
        docs_url="/docs" if settings.mock_mode else None,
        redoc_url=None,
    )
    app.state.service = state

    @app.get("/healthz")
    async def healthz() -> JSONResponse:
        return JSONResponse(state.liveness())

    @app.get("/readyz")
    async def readyz() -> JSONResponse:
        body, status = state.readiness_report()
        return JSONResponse(body, status_code=status)

    @app.websocket("/stream")
    async def stream(websocket: WebSocket) -> None:
        await _handle_stream(websocket, state)

    @app.websocket("/monitor/{session_id}")
    async def monitor(session_id: str, websocket: WebSocket) -> None:
        await _handle_monitor(session_id, websocket, state)

    @app.websocket("/app-call/{session_id}")
    async def app_call(session_id: str, websocket: WebSocket) -> None:
        await _handle_app_call(session_id, websocket, state)

    @app.post("/calls/{session_id}/note")
    async def call_note(session_id: str, request: Request) -> JSONResponse:
        return await _handle_note(session_id, request, state)

    @app.post("/calls/{session_id}/hangup")
    async def call_hangup(session_id: str, request: Request) -> JSONResponse:
        return await _handle_hangup(session_id, request, state)

    @app.post("/brain/turn")
    async def brain_turn(request: Request) -> JSONResponse:
        return await _handle_brain_turn(request, state)

    return app


_brain_singleton: dict[str, Any] = {}


def get_brain(settings: Any) -> Any:
    """The one Luna brain for this process (None when no model key is configured)."""
    from app.brain import Brain
    from app.own_brain import LlmBrain

    if "brain" not in _brain_singleton:
        llm = LlmBrain.from_settings(settings)
        _brain_singleton["brain"] = Brain(llm) if llm is not None else None
    return _brain_singleton["brain"]


async def _handle_brain_turn(request: Request, state: ServiceState) -> JSONResponse:
    """Server-to-server: the web app sends a chat turn (input plus the context it loaded), Luna decides.

    Bearer-authenticated with the bridge secret, like the note and hangup endpoints. The web app keeps
    loading memory and saving the conversation; every decision and the mood engine live here.
    """
    import hmac

    from app.brain import ChatTurn

    secret = state.settings.bridge_secret or ""
    supplied = (request.headers.get("authorization") or "").removeprefix("Bearer ").strip()
    if not secret or not hmac.compare_digest(secret.encode(), supplied.encode()):
        return JSONResponse({"error": "unauthorized"}, status_code=401)
    try:
        body = await request.json()
    except Exception:  # noqa: BLE001
        return JSONResponse({"error": "invalid json"}, status_code=400)
    if body.get("mode") == "call":
        brain = get_brain(state.settings)
        if brain is None:
            return JSONResponse({"error": "no model key configured"}, status_code=503)
        from app.brain import decide_call_reply

        call_history = [
            {"role": "assistant" if m.get("role") == "assistant" else "user", "content": str(m.get("content") or "")}
            for m in (body.get("history") or []) if isinstance(m, dict) and str(m.get("content") or "").strip()
        ]
        if not call_history:
            return JSONResponse({"error": "history required"}, status_code=400)
        try:
            out = await decide_call_reply(
                brain.llm, str(body.get("instructions") or ""), call_history,
                body.get("emotionState") if isinstance(body.get("emotionState"), dict) else None,
            )
        except Exception as exc:  # noqa: BLE001
            logger.warning("brain call turn failed: %s: %s", type(exc).__name__, str(exc)[:300])
            return JSONResponse({"error": "brain failed", "detail": str(exc)[:300]}, status_code=502)
        return JSONResponse(out)
    if body.get("mode") == "photo":
        brain = get_brain(state.settings)
        if brain is None:
            return JSONResponse({"error": "no model key configured"}, status_code=503)
        try:
            reply = await brain.decide_photo(str(body.get("imageUrl") or ""), str(body.get("caption") or ""))
        except Exception as exc:  # noqa: BLE001
            logger.warning("brain photo failed: %s: %s", type(exc).__name__, str(exc)[:300])
            return JSONResponse({"error": "brain failed", "detail": str(exc)[:300]}, status_code=502)
        return JSONResponse({"reply": reply})
    history = [
        {"role": "assistant" if m.get("role") == "assistant" else "user", "content": str(m.get("content") or "")}
        for m in (body.get("history") or []) if isinstance(m, dict) and str(m.get("content") or "").strip()
    ]
    if not history:
        return JSONResponse({"error": "history required"}, status_code=400)
    brain = get_brain(state.settings)
    if brain is None:
        return JSONResponse({"error": "no model key configured"}, status_code=503)
    mode = body.get("mode") if body.get("mode") in ("chat", "chat_voice") else "chat"
    turn = ChatTurn(
        history=history, mode=mode,
        language=str(body.get("language") or "English"),
        contacts_list=str(body.get("contactsList") or ""),
        memory_block=str(body.get("memoryBlock") or ""),
        global_block=str(body.get("globalBlock") or ""),
        emotion_state=body.get("emotionState") if isinstance(body.get("emotionState"), dict) else None,
    )
    try:
        decision = await brain.decide_chat(turn)
    except Exception as exc:  # noqa: BLE001
        logger.warning("brain turn failed: %s: %s", type(exc).__name__, str(exc)[:300])
        return JSONResponse({"error": "brain failed", "detail": str(exc)[:300]}, status_code=502)
    return JSONResponse({
        "intent": decision.intent, "emotionState": decision.emotion_state,
        "model": decision.model, "ms": decision.ms,
    })


async def _handle_hangup(session_id: str, request: Request, state: ServiceState) -> JSONResponse:
    """Server-to-server: the app ended this call, so stop the assistant side too.

    Bearer-authenticated with the bridge secret, like the note endpoint. 404 means
    no live bridge holds this session (already ended, or never connected); the
    app treats that as nothing left to stop.
    """
    import hmac

    secret = state.settings.bridge_secret or ""
    supplied = (request.headers.get("authorization") or "").removeprefix("Bearer ").strip()
    if not secret or not hmac.compare_digest(secret.encode(), supplied.encode()):
        return JSONResponse({"error": "unauthorized"}, status_code=401)

    matches = [
        bridge
        for bridge in list(state.active_bridges)
        if bridge.session is not None and bridge.session.session_id == session_id
    ]
    if not matches:
        return JSONResponse({"ok": False, "found": False}, status_code=404)
    stopped = 0
    for bridge in matches:
        if await bridge.request_hangup("app-hangup"):
            stopped += 1
    return JSONResponse({"ok": True, "found": True, "stopped": stopped})


async def _handle_note(session_id: str, request: Request, state: ServiceState) -> JSONResponse:
    """Server-to-server: the app's API passes the call owner's live note.

    Authenticated with the bridge secret as a bearer token (the browser never
    sees it; Vercel calls this after checking the user owns the call). The
    note only enters the model's context; it never interrupts speech.
    """
    import hmac

    from app.conversation import get_live_conversation

    secret = state.settings.bridge_secret or ""
    supplied = (request.headers.get("authorization") or "").removeprefix("Bearer ").strip()
    if not secret or not hmac.compare_digest(secret.encode(), supplied.encode()):
        return JSONResponse({"error": "unauthorized"}, status_code=401)
    try:
        body = await request.json()
    except Exception:  # noqa: BLE001
        return JSONResponse({"error": "invalid json"}, status_code=400)
    text = body.get("text") if isinstance(body, dict) else None
    if not isinstance(text, str) or not text.strip():
        return JSONResponse({"error": "text required"}, status_code=400)
    conversation = get_live_conversation(session_id)
    if conversation is None or not conversation.add_operator_note(text):
        return JSONResponse({"error": "call not live"}, status_code=409)
    return JSONResponse({"ok": True})


async def _handle_monitor(session_id: str, websocket: WebSocket, state: ServiceState) -> None:
    """Serve one authenticated monitoring subscription.

    Auth is a per-call HMAC token minted by the app's API with the shared
    bridge secret. Without it (or with another call's token) the socket is
    refused before a single audio byte moves.
    """
    from app.monitor import TokenError, get_hub, run_monitor_socket, verify_monitor_token

    settings = state.settings
    if state.shutting_down:
        await websocket.close(code=1013)
        return

    token = websocket.query_params.get("token") or ""
    if settings.mock_mode:
        user_id = "mock-user"
    else:
        try:
            user_id = verify_monitor_token(
                settings.bridge_secret or "", token, session_id=session_id
            )
        except TokenError as exc:
            logger.warning(
                "monitor auth refused",
                extra={"sessionId": session_id, "reason": str(exc)},
            )
            # Accept first so the browser can read WHY. A handshake that is
            # refused before accept() only surfaces as an opaque close (1006)
            # and the app could not tell a bad secret from an unreachable host.
            with contextlib.suppress(Exception):
                await websocket.accept()
                await websocket.send_json(
                    {"type": "error", "reason": "auth-refused", "detail": str(exc)}
                )
                await websocket.close(code=1008)
            return

    from app.conversation import get_live_conversation

    await websocket.accept()
    try:
        # callLive tells the app whether the AI is actually attached to this
        # call on this service. False means audio can never arrive (the relay
        # has not attached, or it used a different session id/secret).
        call_live = get_live_conversation(session_id) is not None
        logger.info(
            "monitor attached",
            extra={"sessionId": session_id, "callLive": call_live},
        )
        await websocket.send_json(
            {"type": "ready", "sessionId": session_id, "userId": user_id, "callLive": call_live}
        )
        # ?audio=0 = captions-only listener (live transcript without the
        # audio stream), so captions work even when not listening in.
        want_audio = websocket.query_params.get("audio", "1") != "0"
        stats = await run_monitor_socket(
            websocket, hub=get_hub(), session_id=session_id, audio=want_audio
        )
        logger.info(
            "monitor session ended audio=%s frames_sent=%s frames_dropped=%s"
            % (want_audio, stats.get("frames"), stats.get("dropped")),
            extra={"sessionId": session_id, **stats},
        )
    except WebSocketDisconnect:
        logger.info("monitor websocket disconnected", extra={"sessionId": session_id})
    except Exception as exc:  # noqa: BLE001 - monitoring must never crash the service
        logger.warning(
            "monitor session failed",
            extra={"sessionId": session_id, "error": type(exc).__name__},
        )
        with contextlib.suppress(Exception):
            await websocket.close(code=1011)


async def _handle_app_call(session_id: str, websocket: WebSocket, state: ServiceState) -> None:
    """One in-app Emysa call: the browser talks to the same GPT-Live conversation
    a WhatsApp call uses (the conversation, not this handler, picks the engine
    and voice from the user's saved choice)."""
    from app.app_call import AppCallTokenError, BrowserAcafSocket, verify_any_app_call_token
    from app.global_config import clear_trainer, mark_trainer

    settings = state.settings
    if state.shutting_down:
        await websocket.close(code=1013)
        return
    token = websocket.query_params.get("token") or ""
    is_trainer = False
    try:
        if settings.mock_mode:
            user_id = "mock-user"
        else:
            user_id, is_trainer = verify_any_app_call_token(settings.bridge_secret or "", token, session_id=session_id)
    except AppCallTokenError as exc:
        logger.warning("app call auth refused", extra={"sessionId": session_id, "reason": str(exc)})
        with contextlib.suppress(Exception):
            await websocket.accept()
            await websocket.send_json({"type": "error", "reason": "auth-refused", "detail": str(exc)})
            await websocket.close(code=1008)
        return

    await websocket.accept()
    if is_trainer:
        # Admin training call: raw Emysa on the draft config. Engine is the admin's pick.
        mark_trainer(session_id, websocket.query_params.get("engine") or "live")
    peer = BrowserAcafSocket(websocket, secret=settings.bridge_secret or "", session_id=session_id, user_id=user_id)
    bridge: AcafBridge | None = None
    try:
        bridge = AcafBridge(websocket=peer, settings=settings, registry=state.registry)  # type: ignore[arg-type]
        state.active_bridges.add(bridge)
        logger.info("app call started", extra={"sessionId": session_id})
        await bridge.run()
    except WebSocketDisconnect:
        logger.info("app call websocket disconnected", extra={"sessionId": session_id})
    except CapacityError as exc:
        logger.warning("refusing app call", extra={"reason": str(exc)})
        with contextlib.suppress(Exception):
            await websocket.send_json({"type": "error", "reason": "busy"})
            await websocket.close(code=1013)
    except Exception as exc:  # noqa: BLE001 - one call must not kill the service
        logger.exception("app call failed", extra={"error": type(exc).__name__, "detail": str(exc)[:300]})
        with contextlib.suppress(Exception):
            await websocket.send_json({"type": "error", "reason": "call-failed"})
            await websocket.close(code=1011)
    finally:
        clear_trainer(session_id)
        if bridge is not None:
            state.active_bridges.discard(bridge)
            with contextlib.suppress(Exception):
                await bridge.close("app-call-ended")


async def _reaper_loop(state: ServiceState) -> None:
    """Periodically stop sessions that are idle or past their limits."""
    while True:
        try:
            await asyncio.sleep(5.0)
            reaped = await state.registry.reap()
            if reaped:
                logger.info(
                    "reaped expired sessions",
                    extra={"count": len(reaped), "sessions": reaped[:10]},
                )
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001 - supervisor must not die
            # A crash here would silently stop all cleanup, and the symptom
            # (sessions leaking) would appear hours later with no connection
            # to this line. Log and keep the loop alive.
            logger.error(
                "session reaper iteration failed",
                extra={"error": type(exc).__name__, "detail": str(exc)[:200]},
            )


async def _handle_stream(websocket: WebSocket, state: ServiceState) -> None:
    """Serve one ACAF bridge connection for the life of one call."""
    settings = state.settings

    if state.shutting_down:
        await websocket.close(code=1013)  # try again later
        return

    await websocket.accept()
    bridge: AcafBridge | None = None
    try:
        bridge = AcafBridge(websocket=websocket, settings=settings, registry=state.registry)
        state.active_bridges.add(bridge)
        await bridge.run()
    except WebSocketDisconnect:
        # The normal end of a call. Not an error.
        logger.info("bridge websocket disconnected")
    except CapacityError as exc:
        logger.warning("refusing session", extra={"reason": str(exc)})
        with contextlib.suppress(Exception):
            await websocket.close(code=1013)
    except ProtocolError as exc:
        logger.warning("bridge protocol error", extra={"reason": str(exc)[:200]})
        with contextlib.suppress(Exception):
            await websocket.close(code=1002)
    except Exception as exc:  # noqa: BLE001 - one call must not kill the service
        logger.exception(
            "bridge failed",
            extra={"error": type(exc).__name__, "detail": str(exc)[:300]},
        )
        with contextlib.suppress(Exception):
            await websocket.close(code=1011)
    finally:
        if bridge is not None:
            state.active_bridges.discard(bridge)
            await bridge.close("websocket-closed")


def main() -> None:
    """Console entrypoint (`python -m app.main`)."""
    import uvicorn

    try:
        settings = load_settings()
    except ConfigError as exc:
        # Print to stderr directly: logging is not configured yet, and this
        # must be visible in a Render deploy log.
        print(f"FATAL: invalid configuration: {exc}", flush=True)
        raise SystemExit(1) from exc

    app = create_app(settings)
    uvicorn.run(
        app,
        host=settings.host,
        port=settings.port,
        # Long-lived WebSocket connections: keep the ping generous so a call
        # is not torn down mid-sentence, and disable the per-request timeout.
        ws_ping_interval=20.0,
        ws_ping_timeout=20.0,
        timeout_keep_alive=75,
        log_config=None,
        access_log=False,  # the bridge logs its own structured lines
    )


if __name__ == "__main__":
    main()
