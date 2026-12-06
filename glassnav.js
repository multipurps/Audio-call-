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
    const root = createRoot(host);
    const render = () => root.render(React.createElement(TabBar, {
      'aria-label': 'Main navigation', items: items(), value: activeTab(),
      onValueChange: (v) => { const real = bar.querySelector(`.tabBtn[data-tab="${v}"]`); if (real) real.click(); },
    }));
    // Bouncy: the bar squashes and springs back whenever the tab changes, and dips while a finger is down.
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let shown = activeTab();
    const bounce = () => {
      if (reduce.matches || !host.animate) return;
      host.animate([
        { transform: 'translateX(-50%) scale(1,1)' },
        { transform: 'translateX(-50%) scale(1.07,.9)', offset: .22 },
        { transform: 'translateX(-50%) scale(.97,1.06)', offset: .48 },
        { transform: 'translateX(-50%) scale(1.02,.99)', offset: .72 },
        { transform: 'translateX(-50%) scale(1,1)' },
      ], { duration: 620, easing: 'cubic-bezier(.34,1.56,.64,1)' });
      try { navigator.vibrate && navigator.vibrate(8); } catch (_) {}
    };
    host.addEventListener('pointerdown', () => host.classList.add('gtPress'));
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => host.addEventListener(ev, () => host.classList.remove('gtPress')));
    render();
    document.body.classList.add('glassNavOn');
    new MutationObserver(() => { render(); const now = activeTab(); if (now !== shown) { shown = now; bounce(); } }).observe(bar, { subtree: true, attributes: true, attributeFilter: ['class'] });
  } catch (err) {
    console.warn('[glassnav] glisse could not load; keeping the regular nav', err);
    document.body.classList.remove('glassNavOn');
  }
})();
