// Recorrido guiado sobre las pantallas reales: oscurece todo menos la parte que se explica.
// Cada paso: { show() prepara la pantalla, at: selectores a destacar, text(), tap: selector que hay que pulsar para seguir }.
const box = els => els.map(e => e.getBoundingClientRect()).reduce((a, r) => ({ l: Math.min(a.l, r.left), t: Math.min(a.t, r.top), r: Math.max(a.r, r.right), b: Math.max(a.b, r.bottom) }), { l: 1e9, t: 1e9, r: -1e9, b: -1e9 });
export function startTour(steps, label, end) {
  const root = document.createElement('div'), pages = document.querySelectorAll('#top, #app, #actions, #notice');
  root.id = 'tour';
  root.innerHTML = '<div class="hole"></div><div class="tip" role="dialog" aria-live="polite"><small></small><p></p><div><button type="button" class="btn btn-light" data-tour="skip"></button><span></span><button type="button" class="btn btn-light" data-tour="back"></button><button type="button" class="btn btn-primary" data-tour="next"></button></div></div>';
  document.body.append(root);
  const [hole, tip] = root.children, button = k => tip.querySelector(`[data-tour=${k}]`), seen = new ResizeObserver(() => place());
  let i = 0, step, wait;
  const targets = () => step.at.map(s => document.querySelector(s)).filter(Boolean);
  function place() {
    const els = targets(); if (!els.length) return;
    const b = box(els), pad = 6, gap = 14, h = tip.offsetHeight, w = tip.offsetWidth, H = innerHeight, l = Math.max(3, b.l - pad), top = Math.max(3, b.t - pad), r = Math.min(document.documentElement.clientWidth - 3, b.r + pad), bottom = Math.min(H - 3, b.b + pad);
    Object.assign(hole.style, { left: l + 'px', top: top + 'px', width: r - l + 'px', height: bottom - top + 'px' });
    // El texto, debajo si cabe; si no, encima; y si no cabe en ninguno, donde menos tape.
    const y = bottom + gap + h <= H - 8 ? bottom + gap : top - gap - h >= 8 ? top - gap - h : H - bottom > top ? H - h - 8 : 8;
    tip.style.top = y + 'px';
    tip.style.left = Math.min(Math.max(8, (l + r - w) / 2), document.documentElement.clientWidth - w - 8) + 'px';
  }
  function go(n, done) {
    clearTimeout(wait); wait = 0; i = n; step = steps[n];
    if (!done) step.show();
    for (const e of pages) e.inert = !step.tap;
    tip.querySelector('small').textContent = label.count(n + 1, steps.length);
    tip.querySelector('p').innerHTML = step.text();
    button('skip').textContent = label.skip; button('back').textContent = label.back; button('next').textContent = n === steps.length - 1 ? label.end : label.next;
    button('skip').hidden = n === steps.length - 1; button('back').hidden = !n; button('next').hidden = !!step.tap;
    root.classList.toggle('tap', !!step.tap);
    // Se deja a la vista la parte destacada, con sitio para el texto.
    const b = box(targets()), free = innerHeight - (b.b - b.t) - tip.offsetHeight;
    if (getComputedStyle(targets()[0].closest('#actions, #top') || document.body).position !== 'fixed') scrollBy({ top: b.t - Math.max(document.querySelector('#top').offsetHeight + 12, free / 3), behavior: 'instant' });
    seen.disconnect(); for (const e of [document.querySelector('#app'), tip]) seen.observe(e);
    place();
    (step.tap ? document.querySelector(step.tap) : button('next')).focus({ preventScroll: true });
  }
  // Mientras dura, solo responden los botones del recorrido y, si el paso lo pide, la parte destacada.
  function click(e) {
    const own = e.target.closest?.('[data-tour]')?.dataset.tour;
    if (step.tap && e.target.closest?.(step.tap)) { if (wait) { e.preventDefault(); e.stopPropagation(); return; } step.before?.(); wait = setTimeout(() => { wait = 0; go(i + 1, true); }, step.pause || 0); return; }
    e.preventDefault(); e.stopPropagation();
    if (own === 'skip' || own === 'next' && i === steps.length - 1) return end();
    if (own) go(i + (own === 'back' ? -1 : 1));
  }
  const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(); } };
  document.addEventListener('click', click, true); document.addEventListener('keydown', key, true);
  addEventListener('resize', place); addEventListener('scroll', place, { passive: true });
  go(0);
  return () => {
    clearTimeout(wait); seen.disconnect(); root.remove(); for (const e of pages) e.inert = false;
    document.removeEventListener('click', click, true); document.removeEventListener('keydown', key, true);
    removeEventListener('resize', place); removeEventListener('scroll', place);
  };
}
