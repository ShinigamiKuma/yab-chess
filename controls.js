// One set of eight keys for every fight, laid out like a controller: four on the left hand, four on the right.
// The Fight Cam reads them as symbols. Crown Quest reads the same keys as move, jump, hit and skills.
const Controls = (() => {
  const node = id => document.getElementById(id);
  // Up, down, left, right on each hand. T X S O are the triangle, cross, square and circle buttons.
  const sets = {
    wasd: { U: 'w', D: 's', L: 'a', R: 'd', T: 'arrowup', X: 'arrowdown', S: 'arrowleft', O: 'arrowright' },
    arrows: { U: 'arrowup', D: 'arrowdown', L: 'arrowleft', R: 'arrowright', T: 'i', X: 'k', S: 'j', O: 'l' }
  };
  const jobs = { U: 'Jump', D: 'Down', L: 'Left', R: 'Right', T: 'Hard punch', X: 'Low kick', S: 'Punch', O: 'Kick' };
  const arrows = { arrowup: 'M12 3 21 13H15.5V21H8.5V13H3z', arrowdown: 'M12 21 21 11H15.5V3H8.5V11H3z', arrowleft: 'M3 12 13 3V8.5H21V15.5H13V21z', arrowright: 'M21 12 11 3V8.5H3V15.5H11V21z' };
  const names = { arrowup: '↑', arrowdown: '↓', arrowleft: '←', arrowright: '→', ' ': 'Space', control: 'Ctrl', shift: 'Shift', alt: 'Alt', backspace: 'Back' };
  // Shift, 1 and 2 always stay free for Roll, Quick and Finish.
  const taken = ['shift', '1', '2', 'escape', 'tab', 'enter', 'p', 'meta', 'dead', 'process', 'unidentified', 'f5', 'f11', 'f12'];
  const signs = Object.keys(sets.wasd);

  // Saved keys are only used when all eight are there and all different.
  function keys() { const saved = progress.keys; return saved && signs.every(sign => typeof saved[sign] === 'string' && saved[sign] && !taken.includes(saved[sign])) && new Set(signs.map(sign => saved[sign])).size === 8 ? saved : sets.wasd; }
  const sign = key => signs.find(one => keys()[one] === key.toLowerCase());
  const name = key => names[key] || (key.length === 1 ? key.toUpperCase() : key[0].toUpperCase() + key.slice(1));
  // What a key looks like in a combo. Arrow keys keep the color of the button they stand for.
  const cap = (key, one) => '<span class="cap">' + (arrows[key] ? `<svg class="sign ${one}" viewBox="0 0 24 24" aria-hidden="true"><path d="${arrows[key]}"/></svg>` : `<b>${name(key).replace(/[<&]/g, '')}</b>`) + '</span>';

  // Show keys to someone typing and symbols to someone touching or holding a controller.
  let mode = matchMedia('(hover: hover) and (pointer: fine)').matches ? 'keys' : 'touch';
  const use = next => { if (mode === next) return; mode = next; document.body.dataset.input = mode; };
  document.body.dataset.input = mode;
  addEventListener('pointerdown', event => { if (event.pointerType === 'touch') use('touch'); }, { capture: true });
  addEventListener('keydown', event => { if (sign(event.key)) use('keys'); }, { capture: true });

  // --- The remapping window ---
  const dialog = node('keys');
  let waiting = '';
  function paint() {
    paintExtras();
    for (const [id, hand] of [['keys-left', signs.slice(0, 4)], ['keys-right', signs.slice(4)]]) node(id).replaceChildren(...hand.map(one => {
      const button = document.createElement('button');
      button.type = 'button'; button.dataset.key = one; button.className = waiting === one ? 'waiting' : '';
      button.innerHTML = waiting === one ? '<b>?</b>' : cap(keys()[one], one);
      button.append(Object.assign(document.createElement('small'), { textContent: jobs[one] }));
      button.setAttribute('aria-label', jobs[one] + ': ' + name(keys()[one]) + '. Change');
      button.addEventListener('click', () => { waiting = waiting === one ? '' : one; paint(); dialog.querySelector(`[data-key=${one}]`).focus(); });
      return button;
    }));
    node('keys-note').textContent = waiting ? 'Press the new key for ' + jobs[waiting] + '.' : 'Click a key to change it.';
    document.querySelectorAll('[data-preset]').forEach(button => button.setAttribute('aria-pressed', signs.every(one => sets[button.dataset.preset][one] === keys()[one])));
  }
  function set(next) { progress.keys = { ...next }; waiting = ''; save(); paint(); }
  // Crown Quest's other keys: jump, roll, block and quick. Each one can be set to any key that is not a reserved one.
  const extraDefaults = { jump: ' ', roll: 'shift', block: 'e', quick: 'q' }, extraNames = { jump: 'Jump', roll: 'Roll', block: 'Block', quick: 'Quick' }, extraReserved = ['escape', 'tab', 'p', 'meta', 'f5', 'f11', 'f12'];
  const extras = () => ({ ...extraDefaults, ...(progress.extra || {}) });
  const extraAct = key => Object.keys(extraDefaults).find(a => extras()[a] === key) || '';
  function setExtra(a, key) { const now = extras(), before = now[a], clash = Object.keys(now).find(b => b !== a && now[b] === key); if (clash) now[clash] = before; now[a] = key; progress.extra = now; waiting = ''; save(); paint(); }
  function paintExtras() {
    const box = node('keys-extra'); if (!box) return;
    box.replaceChildren(...Object.keys(extraDefaults).map(a => { const button = document.createElement('button'); button.type = 'button'; button.className = waiting === 'x:' + a ? 'waiting' : ''; button.innerHTML = waiting === 'x:' + a ? '<b>?</b>' : '<b>' + name(extras()[a]) + '</b>'; button.append(Object.assign(document.createElement('small'), { textContent: extraNames[a] })); button.addEventListener('click', () => { waiting = waiting === 'x:' + a ? '' : 'x:' + a; paint(); dialog.querySelector('[data-extra=' + a + ']')?.focus(); }); button.dataset.extra = a; return button; }));
  }
  dialog.addEventListener('keydown', event => {
    if (!waiting) return;
    event.preventDefault(); event.stopPropagation();
    const key = event.key.toLowerCase();
    if (key === 'escape') { waiting = ''; paint(); return; }
    if (waiting.startsWith('x:')) { if (extraReserved.includes(key)) { node('keys-note').textContent = name(key) + ' is used by the game. Pick another key.'; return; } setExtra(waiting.slice(2), key); return; }
    if (taken.includes(key)) { node('keys-note').textContent = name(key) + ' is used by the game. Pick another key.'; return; }
    // Picking a key that is already in use swaps the two.
    const now = { ...keys() }, clash = signs.find(one => now[one] === key), one = waiting;
    if (clash) now[clash] = now[one];
    now[one] = key; set(now); dialog.querySelector(`[data-key=${one}]`).focus();
  });
  // Space would press the focused button when it is let go.
  dialog.addEventListener('keyup', event => { if (event.key === ' ') event.preventDefault(); });
  dialog.addEventListener('cancel', event => { if (waiting) { event.preventDefault(); waiting = ''; paint(); } });
  document.querySelectorAll('[data-preset]').forEach(button => button.addEventListener('click', () => set(sets[button.dataset.preset])));
  document.querySelectorAll('[data-open-keys]').forEach(button => button.addEventListener('click', () => { waiting = ''; paint(); dialog.showModal(); }));
  return { keys, sign, name, cap, use, extraAct, extras };
})();
