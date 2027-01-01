// Move the Crown Quest buttons on a phone or tablet. Each layout is kept separately for sideways and upright screens.
// "Move buttons" in the fight's pause menu turns on a mode where dragging a button moves it instead of pressing it.
const Layout = (() => {
  const KEY = 'yab-quest-layout-v1', ITEMS = '#brawl .acts > button, #stick';
  const items = () => [...document.querySelectorAll(ITEMS)];
  const keyOf = el => el.id === 'stick' ? 'stick' : el.dataset.act || el.id;
  const side = () => innerWidth > innerHeight ? 'land' : 'port';
  let data = {}, moving = false, drag = null;
  try { data = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { data = {}; }
  const saveData = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* Not saved this time. */ } };
  const place = (el, x, y) => {
    el.style.setProperty('position', 'fixed', 'important');
    el.style.setProperty('left', Math.round(x) + 'px', 'important'); el.style.setProperty('top', Math.round(y) + 'px', 'important');
    el.style.setProperty('right', 'auto', 'important'); el.style.setProperty('bottom', 'auto', 'important');
  };
  function apply() { const set = data[side()] || {}; for (const el of items()) { const p = set[keyOf(el)]; if (p) place(el, p.x, p.y); } }
  function clear() { for (const el of items()) for (const p of ['position', 'left', 'top', 'right', 'bottom']) el.style.removeProperty(p); }

  function start() {
    moving = true; document.body.classList.add('moving');
    document.getElementById('brawl-pause').hidden = true;
    document.getElementById('layout-bar').hidden = false;
  }
  function stop() {
    moving = false; drag = null; document.body.classList.remove('moving');
    document.getElementById('layout-bar').hidden = true;
    document.getElementById('brawl-pause').hidden = false;
    document.getElementById('brawl-resume')?.focus();
  }

  document.addEventListener('DOMContentLoaded', () => {
    apply();
    addEventListener('resize', apply);
    document.getElementById('brawl-layout')?.addEventListener('click', start);
    document.getElementById('layout-done')?.addEventListener('click', stop);
    document.getElementById('layout-reset')?.addEventListener('click', () => { clear(); data = {}; saveData(); });
    const inBar = e => e.target.closest?.('#layout-bar');
    // While moving, a press only moves a button. Nothing else hears it.
    addEventListener('pointerdown', e => {
      if (!moving || inBar(e)) return;
      const el = e.target.closest(ITEMS); if (!el) return;
      e.preventDefault(); e.stopImmediatePropagation();
      const r = el.getBoundingClientRect(); drag = { el, dx: e.clientX - r.left, dy: e.clientY - r.top };
      try { el.setPointerCapture(e.pointerId); } catch { /* Not a real finger. */ }
    }, { capture: true });
    addEventListener('pointermove', e => {
      if (!drag) return; e.preventDefault(); e.stopImmediatePropagation();
      const r = drag.el.getBoundingClientRect();
      place(drag.el, Math.min(Math.max(0, e.clientX - drag.dx), innerWidth - r.width), Math.min(Math.max(0, e.clientY - drag.dy), innerHeight - r.height));
    }, { capture: true });
    for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => {
      if (!drag) return; e.stopImmediatePropagation();
      const el = drag.el; drag = null;
      const s = side(); data[s] ||= {}; data[s][keyOf(el)] = { x: parseFloat(el.style.left), y: parseFloat(el.style.top) }; saveData();
    }, { capture: true });
    addEventListener('click', e => { if (moving && !inBar(e)) { e.preventDefault(); e.stopImmediatePropagation(); } }, { capture: true });
  });
  return { apply, start, stop, get moving() { return moving; } };
})();
