/* Liquid-glass voice recorder for Custom voice. A glass button grows into a wide capsule (jelly spring, response .45 / damping .55)
   holding a mic, a rolling timer and a round stop button; a pink / violet / orange glow breathes inside with the mic level;
   the glass stretches toward the finger and settles back. It only draws: Record and Stop still go through the real
   #recordVoiceBtn, so consent, limits and cloning are unchanged. Reduce Motion: no springs, no stretch, plain fades. */
(() => {
  const $ = (id) => document.getElementById(id);
  const realBtn = $('recordVoiceBtn'), section = $('voiceCloneSection');
  if (!realBtn || !section) return;
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MIC = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" stroke="none"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>';

  const stage = document.createElement('div');
  stage.className = 'vrStage';
  stage.innerHTML = '<i class="vrOrb o1"></i><i class="vrOrb o2"></i><i class="vrOrb o3"></i><i class="vrOrb o4"></i>' +
    '<div class="vrCap" role="group" aria-label="Voice recorder">' +
      '<div class="vrGlow"><i class="g1"></i><i class="g2"></i><i class="g3"></i></div>' +
      '<button type="button" class="vrBtn vrStart" aria-label="Record your voice">' + MIC + '</button>' +
      '<span class="vrMic" aria-hidden="true">' + MIC + '</span>' +
      '<span class="vrTime" aria-live="off"></span>' +
      '<button type="button" class="vrBtn vrStop" aria-label="Stop recording"><b></b></button>' +
    '</div>';
  section.before(stage);
  realBtn.setAttribute('data-vr', '');
  const cap = stage.querySelector('.vrCap'), timeEl = stage.querySelector('.vrTime');
  const g = [...stage.querySelectorAll('.vrGlow i')];

  // glass: the kit's GlassLayer once it has loaded (glasskit.js), CSS glass until then
  let glassOn = false;
  const tryGlass = (n = 0) => {
    if (glassOn) return;
    if (window.LG2 && window.LG2.attachGlass) { try { window.LG2.attachGlass(cap, { material: 'clear' }); glassOn = true; cap.classList.add('vrReal'); } catch (_) {} return; }
    if (n < 40) setTimeout(() => tryGlass(n + 1), 250);
  };
  tryGlass();

  // ---- rolling timer: each digit slides in when it changes (numericText) ----
  let shown = '';
  const setTime = (txt) => {
    if (txt === shown) return;
    const old = shown; shown = txt;
    if (timeEl.children.length !== txt.length) { timeEl.innerHTML = [...txt].map((c) => `<span>${c}</span>`).join(''); return; }
    [...txt].forEach((c, i) => {
      const s = timeEl.children[i];
      if (s.textContent !== c) {
        s.textContent = c;
        if (!reduce()) s.animate([{ transform: 'translateY(55%)', opacity: 0, filter: 'blur(3px)' }, { transform: 'none', opacity: 1, filter: 'blur(0)' }], { duration: 260, easing: 'cubic-bezier(.2,.9,.3,1)' });
        else s.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
      }
    });
  };
  const fmt = (s) => { s = Math.floor(s); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };

  // ---- springs (interruptible: retargeting keeps the velocity) ----
  const OMEGA = 2 * Math.PI / 0.45, ZETA = 0.55;
  const spring = (v = 0) => ({ x: v, v: 0, t: v });
  const step = (s, dt, omega = OMEGA, zeta = ZETA) => { // semi-implicit Euler, small sub-steps
    const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n;
    for (let i = 0; i < n; i++) { const a = -omega * omega * (s.x - s.t) - 2 * zeta * omega * s.v; s.v += a * h; s.x += s.v * h; }
  };
  const grow = spring(0), px = spring(0), py = spring(0);
  let recording = false, level = 0, smooth = 0, lastT = 0, raf = 0, pointer = null, lockUntil = 0;

  // ---- microphone level from the real recording stream ----
  let ac = null, an = null, src = null, data = null, tapped = null;
  const tap = (stream) => {
    if (tapped === stream) return; untap();
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      src = ac.createMediaStreamSource(stream); an = ac.createAnalyser(); an.fftSize = 256; src.connect(an);
      data = new Uint8Array(an.frequencyBinCount); tapped = stream;
    } catch (_) { an = null; }
  };
  const untap = () => { try { src && src.disconnect(); } catch (_) {} src = an = data = tapped = null; };
  const readLevel = () => {
    if (!an) return 0.18 + 0.1 * Math.sin(performance.now() / 420);
    an.getByteTimeDomainData(data);
    let sum = 0; for (let i = 0; i < data.length; i++) { const d = (data[i] - 128) / 128; sum += d * d; }
    return Math.min(1, Math.sqrt(sum / data.length) * 4.2);
  };

  // ---- layout ----
  const IDLE = 76, CAP_H = 96;
  const capW = () => Math.min(360, Math.max(IDLE, stage.clientWidth - 8));
  const paint = (dt, now) => {
    const p = grow.x, w = IDLE + (capW() - IDLE) * p, hgt = IDLE + (CAP_H - IDLE) * Math.min(1.2, p);
    cap.style.width = w + 'px'; cap.style.height = hgt + 'px'; cap.style.borderRadius = Math.min(w, hgt) / 2 + 'px';
    const stretch = reduce() ? 0 : Math.hypot(px.x, py.x);
    const ang = Math.atan2(py.x, px.x) * 180 / Math.PI;
    cap.style.transform = `translate(${px.x.toFixed(1)}px,${py.x.toFixed(1)}px) rotate(${ang}deg) scale(${(1 + stretch / 160).toFixed(3)},${(1 - stretch / 420).toFixed(3)}) rotate(${-ang}deg)`;
    const c = Math.max(0, Math.min(1, (p - 0.35) / 0.5));
    cap.style.setProperty('--c', c.toFixed(3));
    cap.style.setProperty('--s', (1 - Math.min(1, p * 1.6)).toFixed(3));
    // glow breathes with the mic level
    smooth += (level - smooth) * Math.min(1, dt * 9);
    const breath = reduce() ? 0 : 0.5 + 0.5 * Math.sin(now / 520);
    const k = recording ? (0.35 + smooth * 0.9 + breath * 0.18) : 0;
    g.forEach((el, i) => { const ph = reduce() ? 0 : Math.sin(now / (700 + i * 260) + i * 2.1); el.style.opacity = Math.min(1, k * (0.8 + i * 0.1)).toFixed(3); el.style.transform = `translate(${ph * 14}px,${-ph * 6}px) scale(${(0.9 + smooth * 0.7 + breath * 0.1).toFixed(3)})`; });
  };

  const loop = (now) => {
    raf = 0;
    const dt = Math.min(0.05, (now - (lastT || now)) / 1000); lastT = now;
    const rec = window.__voiceRec ? window.__voiceRec() : null;
    const isRec = !!(rec && rec.recorder && !rec.cancelled);
    if (isRec !== recording) { recording = isRec; grow.t = isRec ? 1 : 0; if (reduce()) { grow.x = grow.t; grow.v = 0; } cap.classList.toggle('isRec', isRec); if (isRec) { tap(rec.stream); setTime('00:00'); } else untap(); }
    if (isRec) { level = readLevel(); setTime(fmt((Date.now() - rec.startedAt) / 1000)); }
    cap.classList.toggle('isBusy', !!realBtn.disabled && !isRec);
    if (reduce()) { grow.x = grow.t; grow.v = 0; px.x = py.x = 0; } else {
      step(grow, dt);
      if (pointer) { const r = cap.getBoundingClientRect(), cx = r.left + r.width / 2 - px.x, cy = r.top + r.height / 2 - py.x; px.t = Math.max(-34, Math.min(34, (pointer.x - cx) * 0.16)); py.t = Math.max(-18, Math.min(18, (pointer.y - cy) * 0.16)); } else { px.t = py.t = 0; }
      step(px, dt, OMEGA * 0.9, 0.5); step(py, dt, OMEGA * 0.9, 0.5);
    }
    paint(dt, now);
    const settled = Math.abs(grow.x - grow.t) < 0.002 && Math.abs(grow.v) < 0.01 && Math.abs(px.x) < 0.1 && Math.abs(py.x) < 0.1 && !pointer && !isRec;
    if (!settled || isRec) raf = requestAnimationFrame(loop);
    else lastT = 0;
  };
  const wake = () => { if (!raf && !document.hidden) { lastT = 0; raf = requestAnimationFrame(loop); } };

  // ---- input ----
  const press = (stop) => {
    const now = performance.now(); if (now < lockUntil) return; lockUntil = now + 380; // rapid taps never queue up
    if (stop === recording || !stop && !recording) realBtn.click();
    wake();
  };
  stage.querySelector('.vrStart').addEventListener('click', (e) => { e.stopPropagation(); press(false); });
  stage.querySelector('.vrStop').addEventListener('click', (e) => { e.stopPropagation(); press(true); });
  const move = (e) => { pointer = { x: e.clientX, y: e.clientY }; wake(); };
  cap.addEventListener('pointerdown', (e) => { move(e); try { cap.setPointerCapture(e.pointerId); } catch (_) {} });
  cap.addEventListener('pointermove', (e) => { if (pointer) move(e); });
  const release = () => { pointer = null; wake(); };
  cap.addEventListener('pointerup', release); cap.addEventListener('pointercancel', release); cap.addEventListener('lostpointercapture', release);
  // recording can also start/stop elsewhere (auto-stop at the limit): keep watching while the screen is open
  setInterval(() => { if (!stage.closest('.hidden') && stage.offsetParent) wake(); }, 300);
  document.addEventListener('visibilitychange', wake);
  new ResizeObserver(wake).observe(stage);
  wake();
})();
