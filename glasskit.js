/* Emysa's liquid-glass controls, all from the real bilalgursen/liquid-glass components (MIT, vendor/lg2.js + vendor/lg2.css):
   GlassTabs (bottom nav), Switch (every toggle), GlassDropdownMenu (mood menu), GlassActionButton (Save buttons) and
   GlassLayer (contact cards). They need React 19 and @ui-sdk/react, which the import map in index.html loads from esm.sh.
   The app's own elements stay the source of truth and keep their handlers: every glass control mirrors one and clicks it.
   If anything fails to load, the original controls simply stay. localStorage lg=off disables it. */
(async () => {
  try { if (localStorage.getItem('lg') === 'off') return; } catch (_) {}
  const $ = (id) => document.getElementById(id);
  const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = 'vendor/lg2.css?v=2026-12-09.1'; document.head.appendChild(link);
  let K;
  try { await import('./vendor/lg2.js?v=2026-12-09.1'); K = window.LG2; } catch (err) { console.warn('[glasskit] could not load, keeping the regular controls', err); }
  if (!K) return;
  const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark';
  const part = (name, fn) => { try { fn(); } catch (err) { console.warn('[glasskit] ' + name, err); } };

  // <use href> icons are copied as inline paths: iOS Safari can drop a <use> shadow tree once it is animated or re-parented.
  const inlineIcon = (b) => {
    const svg = b.querySelector('svg'); if (!svg) return '';
    const use = svg.querySelector('use'); const ref = use && (use.getAttribute('href') || '').replace('#', '');
    const sym = ref && document.getElementById(ref);
    return sym ? '<svg class="ic" viewBox="' + (sym.getAttribute('viewBox') || '0 0 24 24') + '" fill="none">' + sym.innerHTML + '</svg>' : svg.outerHTML;
  };

  // ---- bottom nav: GlassTabs ----
  part('tabs', () => {
    const bar = $('tabBar'); if (!bar) return;
    const btns = () => [...bar.querySelectorAll('.tabBtn[data-tab]')];
    const active = () => (bar.querySelector('.tabBtn.active') || {}).dataset?.tab || 'home';
    let host = $('glassTabHost');
    if (!host) { host = document.createElement('div'); host.id = 'glassTabHost'; bar.parentNode.insertBefore(host, bar.nextSibling); }
    const mount = document.createElement('div'); host.appendChild(mount);
    const tabs = K.mountTabs(mount, {
      label: 'Main navigation', value: active(), size: 'lg',
      options: btns().map((b) => ({ value: b.dataset.tab, label: b.getAttribute('aria-label') || b.dataset.tab, iconHtml: inlineIcon(b) })),
      onChange: (v) => { const r = bar.querySelector(`.tabBtn[data-tab="${v}"]`); if (r) r.click(); },
    });
    new MutationObserver(() => tabs.set(active())).observe(bar, { subtree: true, attributes: true, attributeFilter: ['class'] });
    document.body.classList.add('glassNavOn');
  });

  // ---- voice type (Standard / Custom): GlassTabs ----
  part('voicetabs', () => {
    const group = $('voiceTypeGroup'); if (!group) return;
    const btns = () => [...group.querySelectorAll('.segmentedBtn[data-vtype]')];
    const active = () => (group.querySelector('.segmentedBtn.active') || btns()[0]).dataset.vtype;
    const host = document.createElement('div'); host.className = 'lgSeg';
    const mount = document.createElement('div'); host.appendChild(mount);
    group.after(host);
    const tabs = K.mountTabs(mount, {
      label: 'Voice type', value: active(), size: 'lg', allLabels: true,
      options: btns().map((b) => ({ value: b.dataset.vtype, label: b.textContent.trim() })),
      onChange: (v) => { const r = group.querySelector(`.segmentedBtn[data-vtype="${v}"]`); if (r) r.click(); },
    });
    new MutationObserver(() => tabs.set(active())).observe(group, { subtree: true, attributes: true, attributeFilter: ['class'] });
    group.setAttribute('data-lgk', '');
  });

  // ---- toggles: Switch ----
  const switches = [];
  const mountSwitches = () => {
    switches.splice(0).forEach((s) => { s.unmount(); s.host.remove(); s.orig.removeAttribute('data-lgk'); });
    document.querySelectorAll('.toggleSwitch').forEach((orig) => part('switch', () => {
      const row = orig.closest('[role="switch"]');                    // Argue row: its own click handler toggles it
      const on = () => (row ? row.getAttribute('aria-checked') === 'true' : orig.classList.contains('on'));
      const host = document.createElement('span'); host.className = 'lgSw';
      host.addEventListener('click', (e) => e.stopPropagation());
      host.addEventListener('pointerdown', (e) => { if (row) e.preventDefault(); });
      orig.after(host);
      const sw = K.mountSwitch(host, { checked: on(), label: '', theme: isDark() ? 'dark' : 'light', onChange: () => (row || orig).click() });
      new MutationObserver(() => sw.set(on())).observe(row || orig, { attributes: true, attributeFilter: row ? ['aria-checked'] : ['class'] });
      orig.setAttribute('data-lgk', '');
      switches.push({ ...sw, host, orig });
    }));
  };
  part('switches', mountSwitches);
  new MutationObserver(() => part('switches', mountSwitches)).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // ---- mood menu: GlassDropdownMenu ----
  part('mood', () => {
    const float = $('moodFloat'); if (!float) return;
    const items = () => [...document.querySelectorAll('#moodMenu .moodItem')].map((el) => ({ value: el.dataset.mood, label: el.querySelector('.moodName').textContent, sub: (el.querySelector('.moodSub') || {}).textContent || '' }));
    const state = () => {
      const cur = (document.querySelector('#moodMenu .moodItem[aria-checked="true"]') || {}).dataset?.mood || 'natural';
      const list = items();
      if (!$('moodArgueRow').hidden) list.splice(list.findIndex((i) => i.value === 'angry') + 1, 0, { value: '__argue', label: 'Argue', sub: $('moodArgueRow').getAttribute('aria-checked') === 'true' ? 'on' : 'off' });
      return { label: $('moodBtnLabel').textContent, value: cur, items: list };
    };
    const host = document.createElement('span'); host.className = 'lgMood';
    host.addEventListener('pointerdown', (e) => e.preventDefault()); // like the original chip: never blur the text box
    float.appendChild(host);
    const dd = K.mountDropdown(host, {
      init: state(), over: 'edge', from: 'bottom', ariaLabel: 'Call mood',
      onSelect: (v) => { (v === '__argue' ? $('moodArgueRow') : document.querySelector(`#moodMenu .moodItem[data-mood="${v}"]`)).click(); },
    });
    const sync = () => dd.set(state());
    new MutationObserver(sync).observe($('moodMenu'), { subtree: true, attributes: true, attributeFilter: ['aria-checked', 'hidden'] });
    new MutationObserver(sync).observe($('moodBtnLabel'), { childList: true, characterData: true, subtree: true });
    document.body.classList.add('lgMoodOn');
  });

  // ---- Save / Purchase buttons: GlassActionButton ----
  const GREEN = ['#009646', '#35ba00', '#8ceb5a', '#c4ff78'];
  const ACTIONS = [
    // [button id, status id, pending, success, sweep wave]
    ['callAnsweringSaveBtn', 'callAnsweringSaveStatus', 'Saving', 'Saved', null],
    ['memoryAddBtn', 'memoryAddStatus', 'Saving', 'Saved', null],
    ['addTimeBuy', 'addTimeStatus', 'Opening checkout', 'Ready', { from: 'center', colors: GREEN, change: () => {} }],
    ['premiumBuy', 'premiumStatus', 'Opening checkout', 'Ready', { from: 'center', colors: GREEN, change: () => {} }],
  ];
  const settle = (btn, statusId) => new Promise((resolve, reject) => {
    const t0 = Date.now(); const status = $(statusId);
    (async () => {
      await new Promise((r) => setTimeout(r, 350));
      while ((btn.disabled || btn.classList.contains('isLoading')) && Date.now() - t0 < 30000) await new Promise((r) => setTimeout(r, 120));
      const msg = (status && status.textContent || '').trim();
      if (/could not|couldn't|error|failed|try again/i.test(msg)) reject(new Error(msg)); else resolve();
    })();
  });
  ACTIONS.forEach(([id, statusId, pending, success, sweep]) => part('action ' + id, () => {
    const orig = $(id); if (!orig) return;
    const host = document.createElement('div'); host.className = 'lgAct';
    host.addEventListener('click', (e) => e.stopPropagation());
    orig.after(host);
    const labelOf = () => (orig.textContent || '').trim() || 'Save';
    const act = K.mountAction(host, {
      label: labelOf(), pending, success, error: 'Try again', sweep: sweep || undefined, material: 'tinted', size: sweep ? 'lg' : undefined,
      className: id === 'addTimeBuy' ? 'bg-[#30d158] text-neutral-950 data-[state=success]:bg-[#30d158] data-[state=success]:text-neutral-950' : undefined,
      onAction: () => { const form = orig.form; if (orig.disabled) return Promise.reject(new Error('disabled')); if (form && orig.type === 'submit') form.requestSubmit(); else orig.click(); return settle(orig, statusId); },
    });
    const sync = () => { act.set({ label: labelOf(), disabled: orig.disabled }); host.hidden = orig.classList.contains('hidden'); };
    new MutationObserver(sync).observe(orig, { attributes: true, attributeFilter: ['disabled', 'class'], childList: true, characterData: true, subtree: true });
    sync();
    orig.setAttribute('data-lgk', '');
  }));

  // ---- cards and buttons: their GlassLayer (clear = frosted glass, tinted = takes the element's own colour) ----
  part('glass', () => {
    const RULES = [
            ['.pgRow, .dashAvatar, .addTimeUpgrade, .addTimeStepper', 'tinted'],
      ['.stBtn, .callDetailDone, .dialogHeader button[data-dismiss], .callCardBtn, .pgBtn, .dashAddBtn, .dashIconBtn', 'tinted'],
    ];
    const SEL = RULES.map((r) => r[0]).join(',');
    const matType = (el) => (RULES.find((r) => el.matches(r[0])) || [0, 'clear'])[1];
    let count = 0; const MAX = 60;
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting || e.target.offsetWidth < 24 || e.target.offsetHeight < 24) return;
      io.unobserve(e.target);
      if (count >= MAX) return;
      count++;
      try { K.attachGlass(e.target, { material: matType(e.target) }); } catch (_) { count--; }
    }), { rootMargin: '80px' });
    const seen = new WeakSet();
    const scan = (root) => (root.querySelectorAll ? [...root.querySelectorAll(SEL), ...(root.matches && root.matches(SEL) ? [root] : [])] : []).forEach((el) => {
      if (seen.has(el) || el.closest('#glassTabHost')) return; seen.add(el); io.observe(el);
    });
    scan(document.body);
    new MutationObserver((m) => m.forEach((x) => x.addedNodes.forEach((n) => n.nodeType === 1 && scan(n)))).observe(document.body, { childList: true, subtree: true });
  });
})();
