/* Liquid-glass bottom nav using the glisse TabBar (https://glisse.kelvinzhang.com), mounted next to the existing nav.
   The existing .tabBtn buttons stay the source of truth: a tap on the glass bar clicks the matching real button, and
   the glass bar follows whichever real button is .active. If React or glisse cannot load, nothing changes. */
(async () => {
  const bar = document.getElementById('tabBar');
  if (!bar) return;
  try {
    const [React, { createRoot }, { TabBar }] = await Promise.all([
      import('https://esm.sh/react@18.3.1').then((m) => m.default || m),
      import('https://esm.sh/react-dom@18.3.1/client'),
      import('https://esm.sh/glisse@0.6.0?deps=react@18.3.1,react-dom@18.3.1'),
    ]);
    const buttons = () => [...bar.querySelectorAll('.tabBtn[data-tab]')];
    const icon = (btn) => {
      const svg = btn.querySelector('svg'); // keep the app's own icons
      const html = svg ? svg.outerHTML : '';
      return React.createElement('span', { className: 'gtIcon', 'aria-hidden': true, dangerouslySetInnerHTML: { __html: html } });
    };
    const items = () => buttons().map((b) => ({ value: b.dataset.tab, label: (b.getAttribute('aria-label') || b.dataset.tab), icon: icon(b) }));
    const activeTab = () => (bar.querySelector('.tabBtn.active') || {}).dataset?.tab || 'home';

    let host = document.getElementById('glassTabHost');
    if (!host) { host = document.createElement('div'); host.id = 'glassTabHost'; bar.parentNode.insertBefore(host, bar.nextSibling); }
    let mountEl = host.querySelector('#glassTabRoot');
    if (!mountEl) { mountEl = document.createElement('div'); mountEl.id = 'glassTabRoot'; host.appendChild(mountEl); }
    const root = createRoot(mountEl);
    const render = () => root.render(React.createElement(TabBar, {
      'aria-label': 'Main navigation', items: items(), value: activeTab(),
      onValueChange: (v) => { const real = bar.querySelector(`.tabBtn[data-tab="${v}"]`); if (real) real.click(); },
    }));
    render();
    document.body.classList.add('glassNavOn');

    // ---- Liquid swatch + bounce. A glass swatch sits under the selected tab. Its two edges are real springs with different
    // stiffness: the leading edge races ahead and stretches the swatch toward the tab it is heading for, the trailing edge
    // catches up, and both overshoot and settle (that is the bounce). While it travels it squashes thin, then pops back.
    const swatch = document.createElement('div'); swatch.className = 'gtSwatch'; swatch.setAttribute('aria-hidden', 'true'); host.appendChild(swatch);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const tabEls = () => [...host.querySelectorAll('[role="tab"]')].length ? [...host.querySelectorAll('[role="tab"]')] : [...mountEl.querySelectorAll('button')];
    const targetRect = () => {
      const idx = buttons().findIndex((b) => b.dataset.tab === activeTab());
      const el = tabEls()[idx]; if (!el || !el.offsetWidth) return null;
      const h = host.getBoundingClientRect(), r = el.getBoundingClientRect();
      return { l: r.left - h.left, r: r.right - h.left, t: r.top - h.top, b: r.bottom - h.top, idx };
    };
    let L = null, R = null, vL = 0, vR = 0, raf = 0, last = 0, dir = 1, curIdx = -1, speed = 0;
    const draw = (t) => {
      const w = Math.max(8, R - L);
      const stretch = Math.min(1, Math.abs(vL - vR) / 1400 + speed);
      const sy = 1 - 0.16 * stretch, sx = 1 + 0.05 * stretch;
      swatch.style.cssText = `opacity:1;width:${w.toFixed(1)}px;height:${(t.b - t.t).toFixed(1)}px;top:${t.t.toFixed(1)}px;transform:translate3d(${L.toFixed(1)}px,0,0) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
    };
    const step = (now) => {
      const t = targetRect(); if (!t) { raf = 0; return; }
      const dt = Math.min(0.032, (now - (last || now)) / 1000); last = now;
      if (L === null || reduce.matches) { L = t.l; R = t.r; vL = vR = 0; draw(t); raf = 0; return; }
      if (t.idx !== curIdx) { dir = t.idx >= curIdx ? 1 : -1; curIdx = t.idx; }
      const lead = { k: 380, c: 17 }, trail = { k: 150, c: 13 };       // underdamped: they overshoot and settle
      const eL = dir > 0 ? trail : lead, eR = dir > 0 ? lead : trail;
      vL += (-eL.k * (L - t.l) - eL.c * vL) * dt; L += vL * dt;
      vR += (-eR.k * (R - t.r) - eR.c * vR) * dt; R += vR * dt;
      speed = Math.min(1, Math.abs(vL + vR) / 2600);
      draw(t);
      const done = Math.abs(L - t.l) < .3 && Math.abs(R - t.r) < .3 && Math.abs(vL) < 8 && Math.abs(vR) < 8;
      if (done) { L = t.l; R = t.r; vL = vR = 0; speed = 0; draw(t); raf = 0; last = 0; return; }
      raf = requestAnimationFrame(step);
    };
    const kick = () => { if (!raf) { last = 0; raf = requestAnimationFrame(step); } };
    // The tab you land on pops like jelly.
    const pop = (idx) => {
      const el = tabEls()[idx]; const ic = el && el.querySelector('.gtIcon, svg'); if (!ic || reduce.matches || !ic.animate) return;
      ic.animate([{ transform: 'scale(1)' }, { transform: 'scale(.72,1.18)', offset: .2 }, { transform: 'scale(1.22,.86)', offset: .45 }, { transform: 'scale(.94,1.06)', offset: .7 }, { transform: 'scale(1)' }],
        { duration: 560, easing: 'cubic-bezier(.34,1.56,.64,1)' });
      try { navigator.vibrate && navigator.vibrate(8); } catch (_) {}
    };
    // The whole bar dips under your finger and springs back.
    host.addEventListener('pointerdown', () => host.classList.add('gtPress'));
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => host.addEventListener(ev, () => host.classList.remove('gtPress')));
    let shown = activeTab();
    new MutationObserver(() => {
      render();
      const now = activeTab();
      if (now !== shown) { shown = now; kick(); setTimeout(() => pop(buttons().findIndex((b) => b.dataset.tab === now)), 60); }
    }).observe(bar, { subtree: true, attributes: true, attributeFilter: ['class'] });
    addEventListener('resize', kick);
    setTimeout(kick, 120); setTimeout(kick, 600);
  } catch (err) {
    console.warn('[glassnav] glisse could not load; keeping the regular nav', err);
    document.body.classList.remove('glassNavOn');
  }
})();
