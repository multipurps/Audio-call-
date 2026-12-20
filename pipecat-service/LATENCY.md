# Voice latency stack (Batch 4 notes)

Fixed components in code (not tuned in Batch 4 — no evidence to change them
without a real call):

- Paced sender: 20 ms frames (`FRAME_MS`), released up to 200 ms ahead of
  real time (`ASSISTANT_SEND_LEAD_SECS=0.2`). Comment in conversation.py:
  60 ms left no cushion and audio skipped; 200 ms absorbs jitter.
- Underrun reset: 300 ms (`UNDERRUN_RESET_SECS`).
- GPT-Live session opens on answer (not while ringing, to avoid billing
  ringing time). Answer→first-audio is logged (`first_audio_ms`, engine
  summary `gpt_live_first_audio_ms`).
- Inworld agent: client connects at call start (pre-warmed), greeting held
  until answer; `answer_to_greet_ms` and reply latency are logged.
- Avatar greeting: 600 ms media-settle after connect (was hard 5 s).
- Region: render.yaml is Oregon — unfavourable for Lagos/West Africa.
  Moving region is a hosting/cost decision for Raven, not changed here.

Needs a real call to measure: answer→first-word (GPT-Live vs Inworld),
barge-in stop time, backchannel naturalness, silence check-in timing,
avatar greeting promptness, listen-in + transcript sync.
