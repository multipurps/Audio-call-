/* Liquid glass on the log-in / sign-up / setup screens. Uses the real bilalgursen/liquid-glass source (MIT, vendor/liquid-glass.js): each chosen element gets a
   GlassLayer, drawn in WebGL2. Elements are attached lazily as they scroll into view. Where WebGL2 is missing, motion is
   reduced, or localStorage lg=off is set, nothing changes and the normal CSS look stays. */
(() => {
  try { if (localStorage.getItem('lg') === 'off') return; } catch (_) {}
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SELECTOR = '#authScreen .primaryBtn, #authScreen .secondaryBtn, #authScreen .socialBtn, #authScreen .inputWrap, #authScreen .authBack';
  const MAX = 36;
  let count = 0, ready = false;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      if (!ready || e.target.offsetWidth < 24 || e.target.offsetHeight < 24) continue; // hidden menus are tried again when shown
      io.unobserve(e.target);
      if (count >= MAX) continue;
      count++;
      try { window.LG.attachGlass(e.target, { material: e.target.classList.contains('primaryBtn') ? 'tinted' : 'clear', swell: !reduce }); } catch (err) { count--; }
    }
  }, { rootMargin: '80px' });
  const seen = new WeakSet();
  const scan = (root) => {
    (root.matches && root.matches(SELECTOR) ? [root] : []).concat([...(root.querySelectorAll ? root.querySelectorAll(SELECTOR) : [])]).forEach((el) => {
      if (seen.has(el) || el.closest('#glassTabHost')) return;
      seen.add(el); io.observe(el);
    });
  };
  const s = document.createElement('script');
  s.src = 'vendor/liquid-glass.js?v=2026-12-07.1';
  s.onload = () => {
    ready = true;
    document.body.classList.add('lgOn');
    scan(document.body);
    new MutationObserver((muts) => muts.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && scan(n)))).observe(document.body, { childList: true, subtree: true });
  };
  s.onerror = () => {};
  document.head.appendChild(s);
})();
