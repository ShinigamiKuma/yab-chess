// Silly taunts. The computer answers back, two players on one screen each get a button, and online the
// friend's browser is only ever sent a number from 0 to 7, never text.
const Taunts = (() => {
  const node = id => document.getElementById(id), size = 16, rest = 2600;
  const list = [['HA HA!', 'Laugh'], ['YAAAWN', 'Yawn'], ['WAAAH!', 'Cry baby'], ['HONK!', 'Clown'], ['BOK BOK!', 'Chicken'], ['TOO SLOW!', 'Snail'], ['NYEH!', 'Tongue out'], ['TOO EASY!', 'Show off']];
  let side = 'w', last = { w: -rest, b: -rest }, idle = 0;

  // Each picture is a few rectangles on a 16 by 16 grid.
  function draw(canvas, i) {
    canvas.width = canvas.height = size;
    const c = canvas.getContext('2d'), fill = (color, ...boxes) => { c.fillStyle = color; for (const [x, y, w, h] of boxes) c.fillRect(x, y, w, h); }, dark = '#1a0f1c';
    const head = (color, light) => { fill(dark, [4, 1, 8, 14], [2, 2, 12, 12], [1, 4, 14, 8]); fill(color, [4, 2, 8, 12], [3, 3, 10, 10], [2, 4, 12, 8]); fill(light, [4, 3, 5, 1], [3, 4, 2, 2]); };
    if (i === 0) { head('#ffd34d', '#fff3b0'); fill(dark, [3, 6, 1, 1], [4, 5, 2, 1], [6, 6, 1, 1], [9, 6, 1, 1], [10, 5, 2, 1], [12, 6, 1, 1], [4, 8, 8, 4]); fill('#fff', [5, 8, 6, 1]); fill('#ff5f6d', [6, 10, 4, 2]); fill('#7de8ff', [1, 7, 2, 3], [13, 7, 2, 3]); }
    if (i === 1) { head('#b9a5ff', '#e4dbff'); fill(dark, [3, 6, 3, 1], [10, 6, 3, 1], [6, 8, 4, 5]); fill('#ff5f6d', [7, 11, 2, 1]); fill('#fff', [12, 0, 4, 1], [14, 1, 1, 1], [13, 2, 1, 1], [12, 3, 4, 1]); }
    if (i === 2) { head('#ffb8a0', '#ffe0d2'); fill(dark, [3, 5, 3, 1], [10, 5, 3, 1], [5, 10, 6, 3]); fill('#ff5f6d', [6, 11, 4, 2]); fill('#5bc8ff', [3, 6, 2, 8], [11, 6, 2, 8]); fill('#ffffff', [3, 7, 1, 3], [11, 7, 1, 3]); fill('#8a5a2c', [7, 0, 2, 2], [9, 0, 1, 1]); }
    if (i === 3) { head('#fff4ea', '#ffffff'); fill('#ff7a2e', [0, 2, 3, 5], [13, 2, 3, 5]); fill('#4a78ff', [4, 4, 2, 4], [10, 4, 2, 4]); fill(dark, [4, 5, 2, 2], [10, 5, 2, 2]); fill('#ff2f45', [6, 7, 4, 3], [3, 10, 10, 2], [5, 12, 6, 1]); fill('#ffffff', [7, 7, 1, 1], [5, 11, 6, 1]); }
    if (i === 4) { fill('#ff3b4f', [5, 0, 2, 3], [8, 0, 2, 3]); fill(dark, [4, 2, 8, 13], [3, 3, 10, 11]); fill('#ffffff', [4, 3, 8, 11]); fill(dark, [5, 5, 2, 2], [10, 5, 2, 2]); fill('#ffa92e', [7, 7, 4, 2], [8, 9, 2, 1]); fill('#ff3b4f', [8, 10, 2, 3]); fill('#dfe6f5', [4, 11, 3, 3]); }
    if (i === 5) { fill(dark, [4, 3, 9, 10], [0, 9, 15, 5], [0, 4, 4, 9]); fill('#e08a4a', [5, 4, 7, 8]); fill('#8a4a2c', [6, 5, 5, 1], [10, 5, 1, 5], [7, 9, 4, 1], [7, 7, 1, 2], [8, 7, 1, 1]); fill('#b8e06a', [1, 7, 3, 6], [1, 11, 13, 2]); fill('#fff', [0, 4, 2, 2], [3, 4, 2, 2]); fill(dark, [1, 5, 1, 1], [4, 5, 1, 1], [1, 9, 2, 1]); }
    if (i === 6) { head('#8fe07a', '#d8ffc9'); fill('#fff', [3, 4, 4, 4], [9, 5, 3, 2]); fill(dark, [5, 5, 2, 2], [9, 6, 3, 1], [4, 9, 8, 2]); fill('#ff5f8a', [6, 10, 4, 5]); fill('#c43a63', [8, 10, 1, 4]); }
    if (i === 7) { head('#ffb45e', '#ffe0b0'); fill('#ffe45e', [4, 0, 2, 3], [7, 0, 2, 3], [10, 0, 2, 3], [4, 2, 8, 2]); fill(dark, [2, 6, 12, 1], [3, 6, 4, 3], [9, 6, 4, 3], [6, 11, 5, 1], [11, 10, 1, 1]); fill('#7de8ff', [4, 7, 1, 1], [10, 7, 1, 1]); }
    return canvas;
  }

  // The picture pops up beside its owner's panel and never blocks a tap.
  function pop(who, i) {
    const mine = match.human === 'both' ? who === 'w' : who === match.human, panel = node(mine ? 'my-panel' : 'foe-panel').getBoundingClientRect(), tall = innerHeight > innerWidth, box = document.createElement('div');
    document.querySelectorAll('.emote.' + (mine ? 'mine' : 'theirs')).forEach(old => old.remove());
    box.className = 'emote ' + (mine ? 'mine' : 'theirs') + ' e' + i;
    box.append(draw(document.createElement('canvas'), i), Object.assign(document.createElement('b'), { textContent: list[i][0] }));
    if (tall) box.style.right = '14px'; else box.style.left = panel.right + 10 + 'px';
    if (mine) box.style.bottom = (tall ? innerHeight - panel.top + 8 : 12) + 'px'; else box.style.top = (tall ? panel.bottom + 8 : 12) + 'px';
    // An open fight covers the page, so the picture joins it there.
    (document.querySelector('.fight[open], .clash[open]') || document.body).append(box);
    setTimeout(() => box.remove(), 2100);
    Sound.play('taunt', i);
  }
  const ready = who => performance.now() - last[who] >= rest;
  const playing = () => Boolean(match) && match.mode !== 'trial' && !result && !match.replaying;

  function send(i) {
    close();
    if (!playing() || !ready(side)) return;
    last[side] = performance.now();
    pop(side, i); cool(side);
    if (match.mode === 'online') Online.send({ t: 'taunt', i });
    else if (match.mode !== 'local' && Math.random() < .65) later(900 + Math.random() * 900, [0, 3, 4, 6, 7, 2]);
  }
  function cool(who) { const button = node(match.human === 'both' && who === 'b' ? 'taunt-foe' : 'taunt'); button.disabled = true; setTimeout(() => { button.disabled = false; }, rest); }
  function hear(i) { const who = Chess.other(match.human); if (!progress.settings.taunts || !Number.isInteger(i) || !list[i] || performance.now() - last[who] < rest * .8) return; last[who] = performance.now(); pop(who, i); }

  // The computer waits a moment, then picks one that suits what just happened.
  function later(ms, picks) { const id = matchId; setTimeout(() => { if (id === matchId && playing() && document.body.dataset.screen === 'hud' && !document.querySelector('dialog[open]')) hear(picks[Math.floor(Math.random() * picks.length)]); }, ms); }
  function react(event) {
    clearTimeout(idle);
    if (!match || ['trial', 'local', 'online'].includes(match.mode) || result) return;
    const theirs = event.mover !== match.human;
    if (theirs && event.taken && Math.random() < (event.taken === 'p' ? .2 : .5)) later(1100, [0, 6, 7]);
    else if (theirs && event.check && Math.random() < .35) later(900, [7, 4]);
    else if (!theirs && event.taken && event.taken !== 'p' && Math.random() < .35) later(900, [2, 3]);
    // Think too long and it gets bored.
    if (theirs) { const at = played.length; idle = setTimeout(() => { if (match && played.length === at) later(0, [1, 5]); }, 24000); }
  }

  // --- The tray ---
  const tray = node('taunts');
  tray.append(...list.map(([words, name], i) => { const button = Object.assign(document.createElement('button'), { type: 'button', ariaLabel: name }); button.append(draw(document.createElement('canvas'), i), Object.assign(document.createElement('small'), { textContent: words })); button.addEventListener('click', () => send(i)); return button; }));
  const mute = Object.assign(document.createElement('button'), { type: 'button', id: 'taunt-mute' });
  mute.addEventListener('click', () => { progress.settings.taunts = !progress.settings.taunts; save(); label(); });
  tray.append(mute);
  const label = () => { mute.textContent = progress.settings.taunts ? 'Mute their taunts' : 'Unmute their taunts'; mute.hidden = match?.mode === 'local'; };
  function open(who) {
    if (!tray.hidden && side === who) { close(); return; }
    if (!playing()) return;
    side = who; label(); tray.hidden = false;
    const top = match.human === 'both' && who === 'b', panel = node(top ? 'foe-panel' : 'my-panel').getBoundingClientRect(), tall = innerHeight > innerWidth;
    Object.assign(tray.style, { left: tall ? '' : panel.right + 10 + 'px', right: tall ? '8px' : '', top: top ? (tall ? panel.bottom + 8 : 12) + 'px' : '', bottom: top ? '' : (tall ? innerHeight - panel.top + 8 : 12) + 'px' });
    tray.firstChild.focus({ preventScroll: true });
  }
  function close() { tray.hidden = true; }
  node('taunt').addEventListener('click', () => open(match.human === 'both' ? 'w' : match.human));
  node('taunt-foe').addEventListener('click', () => open('b'));
  document.addEventListener('pointerdown', event => { if (!tray.hidden && !event.target.closest('#taunts, #taunt, #taunt-foe')) close(); }, { capture: true });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !tray.hidden) { event.preventDefault(); event.stopPropagation(); close(); node('taunt').focus(); } }, { capture: true });
  return { list, draw, hear, react, close };
})();
