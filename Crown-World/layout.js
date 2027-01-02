// Move the fight buttons on a phone or tablet. Each layout is kept separately for sideways and upright screens.
// "Move buttons" in the pause menu turns on a mode where dragging a button moves it instead of pressing it.
const Layout = (() => {
  const KEY = 'yab-crown-layout-v1';
  // Everything on the screen can move except the health bar (#hp). Messages (toast, call, banner) follow the game, so they stay put.
  const SELECT = '.pads > button, #stick, #look, #north, #skills > button, #mp, #xp, #purse, #arts, #goal, #bag, #help, #stop, #boss, #combo';
  const items = () => [...document.querySelectorAll(SELECT)];
  const keyOf = el => el.id === 'stick' ? 'stick' : el.dataset.act || el.id;
  const side = () => innerWidth > innerHeight ? 'land' : 'port';
  let data = {}, moving = null, drag = null;
  try { data = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { data = {}; }
  const saveData = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* Not saved this time. */ } };
  const place = (el, x, y) => {
    // Keep the size it had in the page, so a bar inside a box does not stretch when it leaves the box.
    // Round buttons, the stick and the wheel keep their own CSS size. Measuring them here squeezed them into thin ovals.
    if (!el.matches('.pad, #stick, #look, #skills > button') && !el.style.getPropertyValue('width')) el.style.setProperty('width', Math.ceil(el.getBoundingClientRect().width) + 'px', 'important');
    el.style.setProperty('position', 'fixed', 'important');
    el.style.setProperty('left', Math.round(x) + 'px', 'important'); el.style.setProperty('top', Math.round(y) + 'px', 'important');
    el.style.setProperty('right', 'auto', 'important'); el.style.setProperty('bottom', 'auto', 'important');
    // Some items are centred with a transform. Drop it, so the place you drop it is the place it stays.
    el.style.setProperty('transform', 'none', 'important');
  };
  function apply() { const set = data[side()] || {}; for (const el of items()) { const p = set[keyOf(el)]; if (p) place(el, p.x, p.y); } }
  function clear() { for (const el of items()) for (const p of ['position', 'left', 'top', 'right', 'bottom', 'transform', 'width']) el.style.removeProperty(p); }

  function start(back) {
    moving = back || (() => {});
    for (const n of document.querySelectorAll('.sheet')) n.hidden = true;
    document.body.classList.add('moving');
    document.getElementById('layout-bar').hidden = false;
  }
  function stop() {
    moving = null; drag = null;
    document.body.classList.remove('moving');
    document.getElementById('layout-bar').hidden = true;
    const pause = document.getElementById('pause'); if (pause) pause.hidden = false;
  }

  document.addEventListener('DOMContentLoaded', () => {
    apply();
    addEventListener('resize', apply);
    document.getElementById('pause-layout')?.addEventListener('click', () => start());
    document.getElementById('layout-done')?.addEventListener('click', stop);
    document.getElementById('layout-reset')?.addEventListener('click', () => { clear(); data = {}; saveData(); });
    // While moving, a press only moves a button. Nothing else hears it.
    const inBar = e => e.target.closest?.('#layout-bar');
    addEventListener('pointerdown', e => {
      if (!moving || inBar(e)) return;
      const el = e.target.closest(SELECT); if (!el) return;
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
  return { apply, start, stop, get moving() { return !!moving; } };
})();
