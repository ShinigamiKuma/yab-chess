// The end of a boss fight. He drops to his knees and the fight stops, so it is clear that he is beaten. Then:
//   CHECKMATE drops the King on him. Doing nothing for a while ends it too.
//   TAUNT is the secret: it opens a row of six random presses. Start within 2 seconds, at most 2 mistakes, and it becomes the ultimate checkmate.
const Finish = kit => {
  const $ = id => document.getElementById(id), START = 2, NEXT = 1.2, SLIPS = 2, LONG = 6, any = list => list[Math.floor(Math.random() * list.length)];
  const lines = ['Is that all?', 'My pawn hits harder!', 'You blinked first.', 'Want to try again? No?', 'Stars fall. You too.', 'Go home, horoscope!'];
  let f = null;
  function start(b) {
    f = { b, t: 0, left: 10, mode: 'ask', spent: false, row: [], at: 0, slips: 0, time: 0 }; b.hp = 0; b.stun = 0; b.hide = false; b.draw = b.up = b.rear = b.bow = b.twist = b.pace = 0; b.white = 0; kit.clear(); kit.slow(.15, 1.1); kit.impact(2); kit.jolt(1.6, .2); kit.sound('versus'); kit.heat(.2); kit.banner(b.name + ' IS BEATEN', 'Press TAUNT (T) for the secret ending', 3.2); kit.me.power = 100; paint();
  }
  const stop = () => { f = null; paint(); };
  function paint() {
    const box = $('finish'); box.hidden = !f || f.mode === 'king'; if (box.hidden) return; const row = f.mode === 'row'; $('finish-row').hidden = !row; $('finish-ask').hidden = row; $('finish-taunt').hidden = f.spent;
    $('finish-note').textContent = row ? f.at ? 'Keep going!' : 'Quick! Copy the row' : f.spent ? 'Finish him' : 'He cannot move. Press TAUNT for the secret, or CHECKMATE to finish him'; if (!row) return;
    $('finish-row').replaceChildren(...f.row.map((k, i) => { const n = document.createElement('kbd'); n.textContent = kit.sign(k); n.className = i < f.at ? 'ok' : i === f.at ? 'now' : ''; return n; })); $('finish-slips').textContent = f.slips ? `${f.slips} of ${SLIPS} mistakes` : '';
  }
  function taunt() {
    if (f.spent || f.mode !== 'ask') return; f.spent = true; f.mode = 'row'; f.at = f.slips = 0; f.time = START; f.row = []; while (f.row.length < LONG) { const k = any('UDLRUDLRJK'); if (k !== f.row.at(-1)) f.row.push(k); }
    const m = kit.me; m.act = ''; m.yaw = Math.atan2(f.b.x - m.x, f.b.z - m.z); kit.say(any(lines), m.x, m.y + 2.9, m.z, '#fff3c4', 1.5); kit.sound('voice', ['p', 1]); paint();
  }
  function press(k) {
    if (f.row[f.at] === k) { f.at++; f.time = NEXT; kit.sound('hit', f.at); kit.ringAt(kit.me.x, kit.me.y + .1, kit.me.z, 1.5 + f.at * .4, kit.colors.gold, .3); if (f.at === f.row.length) return ultimate(); }
    else { f.slips++; f.time = Math.max(f.time, .7); kit.sound('nope'); if (f.slips > SLIPS) return miss('THREE MISTAKES'); } paint();
  }
  function miss(why) { f.mode = 'ask'; f.left = Math.max(f.left, 5); kit.sound('nope'); kit.say(why, kit.me.x, kit.me.y + 2.9, kit.me.z, '#ff9a8a', 1.5); paint(); }
  // Hidden: TAUNT again within 4 seconds of the checkmate. Nothing on screen says so.
  function secret() { f.secret = 0; kit.secret(); kit.banner('SECRET FOUND', 'A hidden weapon', 3); kit.sound('win'); paint(); }
  function mate() { if (f.mode !== 'ask') return; f.mode = 'king'; f.t = 0; f.fell = true; kit.king(); paint(); }
  function ultimate() { f.mode = 'king'; f.t = 0; f.fell = false; f.best = true; f.secret = 4; kit.banner('ULTIMATE CHECKMATE', 'Every piece answers your call', 3); kit.me.act = ''; kit.perform('mate'); paint(); }
  // Real time, so slow motion never eats the two seconds.
  function tick(dt) {
    if (!f) return; const m = kit.me; f.t += dt; if (f.secret > 0) f.secret -= dt; m.safe = 1; f.b.sad = Math.min(1, (f.b.sad || 0) + dt * 2); if (f.b.sign === 'bull') Folk.blend(f.b.pose, f.b.pose, Folk.P.slam, Math.min(1, dt * 7)); if (Math.random() < dt * 9) { const a = f.t * 5; kit.flare(f.b.x + Math.cos(a), f.b.y + (f.b.sign === 'bull' ? 4.4 : 6), f.b.z + Math.sin(a), .4, kit.colors.gold, .3); }
    if (f.mode === 'ask' && (f.left -= dt) <= 0) { const { b } = f; stop(); return kit.down(b, {}); }
    if (f.mode === 'row') { if (!m.act) Folk.blend(m.pose, m.pose, Folk.P.win, Math.min(1, dt * 14)); if ((f.time -= dt) <= 0) return miss('TOO SLOW'); $('finish-time').style.setProperty('--v', Math.max(0, f.time / (f.at ? NEXT : START)).toFixed(3)); }
    if (f.mode === 'king') { if (!f.fell && f.t > 2) { f.fell = true; f.t = 2; m.act = ''; kit.king(); } else if (f.fell && (kit.landed() || f.t > 6)) { const { b, best } = f; stop(); kit.down(b, { quick: true, best }); } }
  }
  return {
    start, tick, stop, get on() { return !!f; }, get still() { return !!f && f.mode === 'row'; }, get state() { return f; },
    // The first moment is ignored, so the last blows of the fight do not press a button.
    act(what) { if (what === 'taunt' && f.mode === 'king' && f.secret > 0) return secret(); if (f.mode === 'ask' && f.t < .5) return; if (f.mode === 'row') { if (what === 'light') press('J'); else if (what === 'heavy') press('K'); } else if (what === 'king') mate(); else if (what === 'taunt') taunt(); },
    dir(c) { if (f?.mode !== 'row') return false; press(c); return true; },
    draw(V) { if (!f || f.mode === 'king') return; const { b } = f; V.floor(b.x, b.y + .09, b.z, 3.6, [1.9, 1.3, .35, 0], 6, .5 + Math.sin(f.t * 4) * .2); V.light(b.x, b.y + 4, b.z, 11, 1.7, 1.2, .5); }
  };
};
