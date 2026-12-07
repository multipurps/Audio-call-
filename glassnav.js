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
    const icon = (btn, on) => {
      const svg = btn.querySelector('svg'); // keep the app's own icons
      const html = svg ? svg.outerHTML : '';
      return React.createElement('span', { className: 'gtIcon' + (on ? ' on' : ''), 'data-icon': btn.dataset.tab, 'aria-hidden': true, dangerouslySetInnerHTML: { __html: html } });
    };
    const items = () => buttons().map((b) => ({ value: b.dataset.tab, label: (b.getAttribute('aria-label') || b.dataset.tab), icon: icon(b, b.classList.contains('active')) }));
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

    // The selected tab's icon animates (see .gtIcon.on in styles.css); the animation replays each time a tab becomes active.
    new MutationObserver(render).observe(bar, { subtree: true, attributes: true, attributeFilter: ['class'] });
  } catch (err) {
    console.warn('[glassnav] glisse could not load; keeping the regular nav', err);
    document.body.classList.remove('glassNavOn');
  }
})();
