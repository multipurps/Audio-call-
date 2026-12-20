/* glisse (https://glisse.kelvinzhang.com) controls, used exactly as in its examples:
   SegmentedControl -> Voice type tabs, Stepper -> credit quantity, Menu -> call mood.
   The app's own controls stay in the page, hidden, as the source of truth: each glisse control mirrors one and clicks it.
   If glisse cannot load, the regular controls stay visible. */
(async () => {
  try { if (localStorage.getItem('gk') === 'off') return; } catch (_) {}
  const $ = (id) => document.getElementById(id);
  let React, createRoot, G;
  try {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://cdn.jsdelivr.net/npm/glisse@1.0.2/dist/styles.css'; document.head.appendChild(css);
    [React, { createRoot }, G] = await Promise.all([
      import('https://esm.sh/react@18.3.1').then((m) => m.default || m),
      import('https://esm.sh/react-dom@18.3.1/client'),
      import('https://esm.sh/glisse@1.0.2?deps=react@18.3.1,react-dom@18.3.1'),
    ]);
  } catch (err) { console.warn('[glissekit] could not load glisse, keeping the regular controls', err); return; }
  const h = React.createElement;
  const part = (name, fn) => { try { fn(); } catch (err) { console.warn('[glissekit] ' + name, err); } };
  // A tiny holder so the vanilla side can push new state into a mounted React tree.
  const mount = (host, view, init) => {
    const root = createRoot(host); let state = init;
    const render = () => root.render(view(state));
    render();
    return { set: (s) => { state = s; render(); } };
  };

  // ---- Voice type: SegmentedControl ----
  part('voice', () => {
    const group = $('voiceTypeGroup'); if (!group) return;
    const btns = () => [...group.querySelectorAll('.segmentedBtn[data-vtype]')];
    const active = () => (group.querySelector('.segmentedBtn.active') || btns()[0]).dataset.vtype;
    const host = document.createElement('div'); host.className = 'gkSeg'; group.after(host);
    const items = btns().map((b) => ({ value: b.dataset.vtype, label: b.textContent.trim() }));
    const seg = mount(host, (v) => h(G.SegmentedControl, { 'aria-label': 'Voice type', items, value: v, onValueChange: (n) => { const r = group.querySelector(`.segmentedBtn[data-vtype="${n}"]`); if (r) r.click(); } }), active());
    new MutationObserver(() => seg.set(active())).observe(group, { subtree: true, attributes: true, attributeFilter: ['class'] });
    group.setAttribute('data-gk', '');
  });

  // ---- Credit quantity: Stepper ----
  part('stepper', () => {
    const label = $('addTimeQty'), minus = $('addTimeMinus'), plus = $('addTimePlus'); if (!label || !minus || !plus) return;
    const wrap = minus.closest('.addTimeStepper'); if (!wrap) return;
    const read = () => { const m = /(\d+)\s*\/\s*(\d+)/.exec(label.textContent || ''); return m ? { v: +m[1], max: +m[2] } : { v: 1, max: 1 }; };
    const host = document.createElement('div'); host.className = 'gkStep'; wrap.after(host);
    const view = (s) => h(G.Stepper, { 'aria-label': 'Credit packs', value: s.v, min: 1, max: Math.max(1, s.max), disabled: s.max <= 1, onValueChange: (n) => {
      // The real buttons own the quantity (and the price): press them until it matches.
      let guard = 12;
      while (guard-- > 0) { const cur = read().v; if (cur === n) break; (n > cur ? plus : minus).click(); if (read().v === cur) break; }
    } });
    const st = mount(host, view, read());
    new MutationObserver(() => st.set(read())).observe(label, { childList: true, characterData: true, subtree: true });
    wrap.setAttribute('data-gk', '');
  });

  // ---- Call mood: Menu ----
  part('mood', () => {
    const float = $('moodFloat'), menu = $('moodMenu'), btn = $('moodBtn'); if (!float || !menu || !btn) return;
    const entries = () => {
      const cur = (menu.querySelector('.moodItem[aria-checked="true"]') || {}).dataset?.mood;
      const list = [...menu.querySelectorAll('.moodItem')].map((el) => {
        const name = el.querySelector('.moodName').textContent, sub = (el.querySelector('.moodSub') || {}).textContent || '';
        return { label: h('span', { style: { fontWeight: el.dataset.mood === cur ? 700 : 500 } }, name, sub ? h('small', { style: { opacity: .55, marginLeft: 8, fontWeight: 400 } }, sub) : null), onSelect: () => el.click() };
      });
      const argue = $('moodArgueRow');
      if (argue && !argue.hidden) { list.push('separator'); list.push({ label: 'Argue: ' + (argue.getAttribute('aria-checked') === 'true' ? 'on' : 'off'), onSelect: () => argue.click() }); }
      return list;
    };
    const host = document.createElement('span'); host.className = 'gkMood';
    // Do NOT preventDefault pointerdown here: menu triggers open on
    // pointerdown and honour defaultPrevented, so cancelling it left the
    // Mood button showing no options. Restore composer focus afterwards.
    host.addEventListener('pointerup', () => { const input = $('briefInput'); if (input && document.activeElement !== input) input.focus({ preventScroll: true }); });
    float.appendChild(host);
    const label = () => ($('moodBtnLabel') || {}).textContent || 'Mood';
    const mood = mount(host, (s) => h(G.Menu, { 'aria-label': 'Call mood: ' + s.label, align: 'end', items: s.items, icon: h('span', { style: { fontSize: 13, fontWeight: 600 } }, s.label) }), { label: label(), items: entries() });
    const sync = () => mood.set({ label: label(), items: entries() });
    new MutationObserver(sync).observe(menu, { subtree: true, attributes: true, attributeFilter: ['aria-checked', 'hidden'] });
    if ($('moodBtnLabel')) new MutationObserver(sync).observe($('moodBtnLabel'), { childList: true, characterData: true, subtree: true });
    btn.setAttribute('data-gk', ''); menu.setAttribute('data-gk', '');
  });
})();
