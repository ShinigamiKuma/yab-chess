// Keys for the 3D world. Each action can be set to any key. Swapping works like the chess Fight Cam:
// picking a key that another action uses gives that action the key this one had. Saved on this device only.
const Keymap = (() => {
  const KEY = 'yab-crown-keys-v1';
  const fights = ['light', 'heavy', 'guard', 'dodge', 'jump', 'king', 'taunt', 'skill0', 'skill1', 'skill2'];
  const acts = [['light', 'Sword'], ['heavy', 'Lift'], ['guard', 'Block'], ['dodge', 'Roll'], ['jump', 'Jump'], ['king', 'Checkmate'], ['taunt', 'Taunt'], ['skill0', 'Tornado'], ['skill1', 'Earthquake'], ['skill2', 'Thunder'], ['up', 'Move up'], ['down', 'Move down'], ['left', 'Move left'], ['right', 'Move right']];
  // The first key of each action is the one shown. Older players keep every key they had.
  const defaults = { light: ['arrowleft', 'j'], heavy: ['arrowup', 'k'], guard: ['arrowdown', 'i', 'f'], dodge: ['enter', 'l', 'shift'], jump: [' '], king: ['arrowright', 'r'], taunt: ['t'], skill0: ['1', 'u'], skill1: ['2', 'o'], skill2: ['3', 'p'], up: ['w'], down: ['s'], left: ['a'], right: ['d'] };
  const reserved = ['escape', 'tab'];
  const clone = value => JSON.parse(JSON.stringify(value));
  const load = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (saved && typeof saved === 'object') { const map = clone(defaults); for (const a in map) if (Array.isArray(saved[a])) map[a] = saved[a].filter(k => typeof k === 'string' && k && !reserved.includes(k)); return map; }
    } catch { /* Private browsing: defaults. */ }
    return clone(defaults);
  };
  let map = load(), waiting = '', note = '';
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(map)); } catch { /* Not saved, but the keys still work. */ } };
  const name = k => ({ ' ': 'Space', arrowup: '↑', arrowdown: '↓', arrowleft: '←', arrowright: '→', enter: 'Enter', shift: 'Shift' })[k] || (k.length === 1 ? k.toUpperCase() : k);

  // What a key does in a fight, and which way it walks.
  const action = key => fights.find(a => map[a].includes(key)) || '';
  const move = key => ({ up: 'U', down: 'D', left: 'L', right: 'R' })[['up', 'down', 'left', 'right'].find(a => map[a].includes(key))] || '';
  const down = (a, held) => map[a].some(k => held.has(k));

  // Gives `a` the key, and whoever had it gets what `a` had.
  function set(a, key) {
    const before = map[a][0], other = Object.keys(map).find(b => b !== a && map[b].includes(key));
    if (other) map[other] = map[other].filter(k => k !== key).concat(before && before !== key ? [before] : []);
    map[a] = [key]; save();
  }
  function reset() { map = clone(defaults); waiting = ''; note = ''; save(); paint(); }

  function paint() {
    const list = document.getElementById('keys-list'); if (!list) return;
    list.replaceChildren(...acts.map(([a, label]) => {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'btn keybind' + (waiting === a ? ' waiting' : '');
      const title = document.createElement('span'); title.textContent = label;
      const key = document.createElement('b'); key.textContent = waiting === a ? 'press a key…' : map[a].map(name).join(' / ') || 'none';
      button.append(title, key);
      button.addEventListener('click', () => { waiting = waiting === a ? '' : a; note = waiting ? 'Press the new key for ' + label + '. Esc cancels.' : ''; paint(); });
      return button;
    }));
    const text = document.getElementById('keys-note'); if (text) text.textContent = note || 'Click an action, then press the key you want for it.';
  }
  function show(id) { for (const n of document.querySelectorAll('.sheet')) n.hidden = n.id !== id; }

  document.addEventListener('DOMContentLoaded', () => {
    // Capture first, so the fight does not also act on the key being set.
    addEventListener('keydown', event => {
      if (!waiting) return;
      event.preventDefault(); event.stopImmediatePropagation();
      if (event.ctrlKey || event.metaKey || event.altKey) { note = 'Use one key without Ctrl, Alt or Cmd.'; paint(); return; }
      const key = event.key.toLowerCase();
      if (key === 'escape') { waiting = ''; note = ''; paint(); return; }
      if (reserved.includes(key)) { note = name(key) + ' is used by the game. Pick another key.'; paint(); return; }
      const a = waiting; waiting = ''; set(a, key); note = name(key) + ' is now ' + acts.find(x => x[0] === a)[1] + '.'; paint();
    }, { capture: true });
    document.getElementById('pause-keys')?.addEventListener('click', () => { waiting = ''; note = ''; paint(); show('keys-sheet'); });
    document.getElementById('keys-back')?.addEventListener('click', () => { waiting = ''; show('pause'); });
    document.getElementById('keys-reset')?.addEventListener('click', reset);
    paint();
  });
  return { action, move, down, set, reset, get map() { return map; } };
})();
