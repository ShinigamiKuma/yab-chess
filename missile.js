// Missile Launch: a wall, two fields of 4 by 4, and a king hidden on each side. Both players launch at the same time.
// After a miss you learn how many king moves you were away. Three rounds; if both kings still stand, the next hit wins.
// Against the computer, two on one screen, or online with a code (online.js carries the messages, nothing else is shared).
const Missile = (() => {
  const $ = id => document.getElementById(id), dialog = $('missile'), SIZE = 4, CELLS = SIZE * SIZE, ROUNDS = 3, pays = [2, 4, 6];
  const label = at => 'ABCD'[at % SIZE] + (Math.floor(at / SIZE) + 1), far = (a, b) => Math.max(Math.abs(a % SIZE - b % SIZE), Math.abs(Math.floor(a / SIZE) - Math.floor(b / SIZE)));
  const isCell = at => Number.isInteger(at) && at >= 0 && at < CELLS, all = [...Array(CELLS).keys()];
  // Every place where the king can still be, after these answers.
  const left = shots => all.filter(at => shots.every(shot => far(at, shot.at) === shot.d));
  let g = null, timer = 0, picked = -1, letter = -1, net = null;

  // --- The rules. No drawing here, so tests can check them. ---
  function fresh(mode, level = 1, n = 1) { return { mode, level, n, phase: 'place', round: 1, view: 0, base: [-1, mode === 'cpu' ? Math.floor(Math.random() * CELLS) : -1], ready: [false, mode === 'cpu'], shots: [[], []], winner: null, theirs: false, mine: false }; }
  function guess(shots, level, random = Math.random) {
    const free = all.filter(at => !shots.some(shot => shot.at === at)), smart = left(shots).filter(at => free.includes(at)), list = smart.length && random() < [.25, .65, 1][level - 1] ? smart : free;
    return list[Math.floor(random() * list.length)];
  }
  // What a finished round means: 0 or 1 won, 'both', or nothing yet.
  function judge(shots, round) { const hit = side => shots[side][round - 1]?.d === 0; return hit(0) && hit(1) ? 'both' : hit(0) ? 0 : hit(1) ? 1 : null; }

  // --- Drawing ---
  const names = side => g.mode === 'two' ? ['White', 'Black'][side] : side ? g.mode === 'online' ? 'Your friend' : 'The computer' : 'You';
  function board(node, kind) {
    node.replaceChildren(); node.dataset.kind = kind; const me = g.view, shooter = kind === 'enemy' ? me : 1 - me, owner = 1 - shooter, done = g.phase === 'over';
    const live = kind === 'enemy' ? g.phase === 'aim' : g.phase === 'place', shown = g.shots[shooter].filter((shot, i) => shot.d !== null && (i < g.round - 1 || done || g.phase === 'landed'));
    const corner = document.createElement('i'); node.append(corner); for (const c of 'ABCD') { const n = document.createElement('i'); n.textContent = c; node.append(n); }
    for (const at of all) {
      if (at % SIZE === 0) { const n = document.createElement('i'); n.textContent = at / SIZE + 1; node.append(n); }
      const b = document.createElement('button'), shot = shown.find(s => s.at === at), home = g.base[owner] === at && (done || kind === 'own' && g.mode !== 'two' || kind === 'own' && g.phase === 'place'); b.type = 'button'; b.dataset.at = at; b.disabled = !live || kind === 'enemy' && !!shot;
      b.className = [shot ? shot.d ? 'miss' : 'hit' : '', home ? 'home' : '', live && picked === at ? 'picked' : '', (at + Math.floor(at / SIZE)) % 2 ? 'dark' : ''].filter(Boolean).join(' ');
      b.textContent = shot ? shot.d ? shot.d : home ? '♚\uFE0E' : '×' : home ? '♚\uFE0E' : ''; b.setAttribute('aria-label', label(at) + (shot ? shot.d ? `, ${shot.d} king moves away` : ', hit' : '') + (home ? ', king' : ''));
      b.onclick = () => { if (g.phase === 'aim' && kind === 'enemy' && picked === at) return launch(); picked = at; Sound.play('select'); paint(); node.querySelector(`[data-at="${at}"]`)?.focus(); }; node.append(b);
    }
  }
  function say(text, more = '') { $('missile-say').textContent = text; $('missile-more').textContent = more; }
  function paint() {
    if (!g) return; const phase = g.phase, waiting = phase === 'wait' || phase === 'fly'; dialog.dataset.phase = phase; dialog.dataset.mode = g.mode;
    board($('missile-enemy'), 'enemy'); board($('missile-own'), 'own'); $('missile-round').textContent = phase === 'place' || phase === 'pass' ? '' : g.round > ROUNDS ? 'Next hit wins' : `Round ${g.round} of ${ROUNDS}`;
    const last = g.shots[g.view][g.round - 2], who = g.mode === 'two' ? names(g.view) + ': ' : '';
    if (phase === 'place') say(who ? who + 'hide your king' : 'Hide your king', 'Pick a square on your side of the wall.');
    else if (phase === 'pass') say(`Now ${names(g.view)}`, 'Pass the screen. No peeking!');
    else if (phase === 'aim') say(who ? who + 'where do you launch?' : 'Where do you launch?', last ? `${label(last.at)} was ${last.d} king move${last.d > 1 ? 's' : ''} away.` : matchMedia('(pointer: coarse)').matches ? 'Tap a square.' : 'Click a square, or type it, like B3.');
    else if (phase === 'wait') say(net && !Online.connected ? 'Connection lost' : 'Waiting for your friend…', net && !Online.connected ? 'Trying to come back.' : '');
    const go = $('missile-go'); go.disabled = waiting || phase === 'landed' || (phase === 'place' || phase === 'aim') && picked < 0; go.hidden = waiting || phase === 'landed';
    go.textContent = phase === 'place' ? picked < 0 ? 'Pick a square' : `Hide at ${label(picked)}` : phase === 'pass' ? `I am ${names(g.view)}` : phase === 'aim' ? picked < 0 ? 'Pick a square' : `Launch at ${label(picked)}` : 'Play again';
  }
  function fly(shooter) {
    const own = shooter === g.view, from = $(own ? 'missile-own' : 'missile-enemy').getBoundingClientRect(), shot = g.shots[shooter][g.round - 1], to = $(own ? 'missile-enemy' : 'missile-own').querySelector(`[data-at="${shot.at}"]`).getBoundingClientRect(), area = $('missile-sky');
    const a = [from.x + from.width / 2, from.y + from.height / 2], b = [to.x + to.width / 2, to.y + to.height / 2], n = document.createElement('div'); n.className = 'rocket'; area.append(n);
    const steps = [...Array(13)].map((_, i) => { const k = i / 12, high = Math.min(170, innerHeight * .28); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * high]; });
    const move = n.animate(steps.map(([x, y], i) => { const p = steps[Math.min(12, i + 1)], q = steps[Math.min(11, i)]; return { transform: `translate(${x}px, ${y}px) rotate(${Math.atan2(p[1] - q[1], p[0] - q[0]) + Math.PI / 2}rad)` }; }), { duration: progress.settings.calm ? 300 : 1100, easing: 'ease-in', fill: 'forwards' });
    move.onfinish = () => { const boom = document.createElement('div'); boom.className = shot.d ? 'splash' : 'splash boom'; boom.style.translate = `${b[0]}px ${b[1]}px`; n.replaceWith(boom); setTimeout(() => boom.remove(), 700); };
  }

  // --- Playing ---
  function later(go, ms) { clearTimeout(timer); const mine = g; timer = setTimeout(() => { if (g === mine) go(); }, ms); }
  function press() {
    if (!g) return; if (g.phase === 'over') return again(); if (g.phase === 'pass') { g.phase = g.after; picked = -1; paint(); return focusOn(); }
    if (picked < 0) return; if (g.phase === 'place') place(); else if (g.phase === 'aim') launch();
  }
  function place() {
    const side = g.view; g.base[side] = picked; g.ready[side] = true; picked = letter = -1; Sound.play('land', 'k');
    if (g.mode === 'two' && !g.ready[1]) { g.view = 1; g.phase = 'pass'; g.after = 'place'; }
    else if (g.mode === 'two') { g.view = 0; g.phase = 'pass'; g.after = 'aim'; }
    else if (g.mode === 'online') { Online.send({ t: 'ready', n: g.n }); g.phase = g.ready[1] ? 'aim' : 'wait'; }
    else g.phase = 'aim';
    paint(); focusOn();
  }
  function launch() {
    const side = g.view, at = picked; if (g.phase !== 'aim' || !isCell(at) || g.shots[side].some(s => s.at === at)) return; picked = letter = -1; Sound.play('power');
    g.shots[side].push({ at, d: g.mode === 'online' ? null : far(at, g.base[1 - side]) });
    if (g.mode === 'two' && side === 0) { g.view = 1; g.phase = 'aim'; paint(); return focusOn(); }
    if (g.mode === 'cpu') { const at2 = guess(g.shots[1], g.level); g.shots[1].push({ at: at2, d: far(at2, g.base[0]) }); }
    if (g.mode === 'online') { Online.send({ t: 'shot', n: g.n, r: g.round, at }); g.phase = 'wait'; paint(); return meet(); }
    volley();
  }
  // Online, a round flies once both shots and both answers are here.
  function meet() { if (g.mode === 'online' && g.phase === 'wait' && [0, 1].every(s => Number.isInteger(g.shots[s][g.round - 1]?.d))) volley(); }
  function volley() {
    if (g.mode === 'two') g.view = 0; g.phase = 'fly'; paint(); say('Missiles away!', ''); Sound.play('fire'); fly(0); fly(1);
    later(() => {
      const end = judge(g.shots, g.round), mine = g.shots[g.view][g.round - 1]; g.phase = 'landed'; paint(); Sound.play(end === null ? 'land' : 'smash', end === null ? 'r' : 2); navigator.vibrate?.(end === null ? 20 : 80);
      if (g.mode === 'two') say(g.shots.map((list, s) => `${names(s)}: ${list[g.round - 1].d ? list[g.round - 1].d + ' away' : 'HIT'}`).join('   ')); else say(mine.d ? `${label(mine.at)}: ${mine.d} king move${mine.d > 1 ? 's' : ''} away` : `${label(mine.at)}: DIRECT HIT!`);
      later(() => end === null ? next() : over(end), 1500);
    }, progress.settings.calm ? 380 : 1180);
  }
  function next() { g.round++; g.view = 0; g.phase = 'aim'; picked = letter = -1; if (g.round === ROUNDS + 1) Sound.play('versus'); paint(); focusOn(); }
  function over(end) {
    g.phase = 'over'; g.winner = end; let more = `It took ${g.round} round${g.round > 1 ? 's' : ''}.`; const won = end === 0;
    if (g.mode === 'online') Online.send({ t: 'base', n: g.n, at: g.base[0] });
    if (g.mode !== 'two' && won) { const wins = progress.brain; wins.missile = (Number(wins.missile) || 0) + 1; if (g.mode === 'cpu') { Coins.pay(pays[g.level - 1]); more += ` +${pays[g.level - 1]} coins.`; } else save(); best(); }
    Sound.play(end === 'both' ? 'rewind' : g.mode === 'two' || won ? 'win' : 'lose'); paint(); say(end === 'both' ? 'Both kings fell. A draw!' : g.mode === 'two' ? names(end) + ' wins!' : won ? 'You win!' : names(1) + ' got your king', more); focusOn();
  }
  function again() {
    if (g.mode === 'online') { g.mine = true; Online.send({ t: 'again', n: g.n }); if (!g.theirs) { say('Waiting for your friend…', ''); $('missile-go').disabled = true; return; } }
    begin(g.mode, g.level, g.n + 1);
  }
  function begin(mode, level, n) { clearTimeout(timer); $('missile-sky').replaceChildren(); g = fresh(mode, level, n); picked = letter = -1; $('missile-note').hidden = true; paint(); focusOn(); }
  function focusOn() { if (dialog.open) (g.phase === 'over' || g.phase === 'pass' ? $('missile-go') : dialog).focus(); }

  // --- Online. Everything that arrives is checked, and everything may arrive twice. ---
  function hear(type, data) {
    if (!net) return;
    if (type === 'waiting') return tell('Send the code to your friend. Keep this page open.'); if (type === 'busy') return tell('One moment…'); if (type === 'absent') return tell('No game with that code yet. Still looking…'); if (type === 'failed') return tell(data.why); if (type === 'full') { hangUp(); return tell('Somebody else already joined that game.'); }
    if (type === 'linked') { Online.send({ t: 'missile' }); if (g?.mode === 'online') sync(); return; }
    if (type === 'missile') { if (g?.mode !== 'online') { Sound.play('versus'); begin('online', 1, 1); } return; }
    if (type === 'who' || type === 'start' || type === 'hello') { if (g?.mode === 'online') return; hangUp(); return tell('That code is for a chess game. Use Play a Friend for it.'); }
    if (type === 'lost') return void (g?.mode === 'online' && g.phase === 'wait' && paint());
    if (type === 'bye') { if (g?.mode === 'online') { clearTimeout(timer); hangUp(); note('Your friend left', 'You can play the computer, or start a new online game.'); } return; }
    if (g?.mode !== 'online') return;
    // A friend who is already in the next game asks for it only after "again", so an old number is simply an echo.
    if (type === 'again') { if (data.n !== g.n) return; g.theirs = true; if (g.mine) begin('online', 1, g.n + 1); else if (g.phase === 'over') $('missile-more').textContent = 'Your friend wants to play again.'; return; }
    if (data.n === g.n + 1 && g.mine) begin('online', 1, data.n); if (data.n !== g.n) return;
    if (type === 'ready') { g.ready[1] = true; if (g.phase === 'wait' && g.ready[0] && !g.shots[0].length) { g.phase = 'aim'; paint(); focusOn(); } }
    else if (type === 'shot' && isCell(data.at) && g.ready[0]) {
      const list = g.shots[1], old = list[data.r - 1]; if (old ? old.at !== data.at : data.r !== list.length + 1 || data.r > g.round + 1 || list.some(s => s.at === data.at)) return;
      if (!old) list.push({ at: data.at, d: far(data.at, g.base[0]) }); Online.send({ t: 'answer', n: g.n, r: data.r, d: far(data.at, g.base[0]) }); meet();
    } else if (type === 'answer' && Number.isInteger(data.d) && data.d >= 0 && data.d < SIZE) { const shot = g.shots[0][data.r - 1]; if (shot && shot.d === null) { shot.d = data.d; meet(); } }
    else if (type === 'base' && isCell(data.at)) { g.base[1] = data.at; if (g.phase === 'over') { const text = $('missile-say').textContent, more = $('missile-more').textContent; paint(); say(text, g.shots[0].every(s => far(s.at, data.at) === s.d) ? more : 'Their answers do not match where the king was.'); } }
  }
  // After a break, say again what the other side may have missed.
  function sync() { if (g.ready[0]) Online.send({ t: 'ready', n: g.n }); g.shots[0].forEach((s, i) => { if (s.d === null) Online.send({ t: 'shot', n: g.n, r: i + 1, at: s.at }); }); if (g.phase === 'over') Online.send({ t: 'base', n: g.n, at: g.base[0] }); if (g.mine) Online.send({ t: 'again', n: g.n }); paint(); }
  function hangUp() { if (net) { net = null; Online.leave(); } g = null; }
  const tell = text => { $('missile-net').textContent = text; };
  function host() { hangUp(); net = 'host'; const code = Online.host(hear), web = location.protocol.startsWith('http'), link = location.href.split('#')[0] + '#missile-' + code; tell('Getting a code…'); $('missile-code').textContent = code; $('missile-made').hidden = false; $('missile-copy').hidden = !web; $('missile-copy').onclick = async () => { try { await navigator.clipboard.writeText(link); tell('Link copied. Keep this page open.'); } catch { tell('Copying is blocked here. Send the code instead.'); } }; }
  function join(text) { const code = Online.clean(text); if (code.length !== 8) return tell('A code has 8 letters and numbers.'); hangUp(); net = 'guest'; $('missile-made').hidden = true; tell('Looking for the game…'); Online.join(code, hear); }

  // --- Opening and closing ---
  function note(title, text) { g = null; $('missile-title').textContent = title; $('missile-text').textContent = text; $('missile-note').hidden = false; $('missile-made').hidden = true; tell(''); $('missile-start').focus(); }
  function best() { const n = Number(progress.brain?.missile) || 0; $('best-missile').textContent = n ? `Wins: ${n}` : 'No win yet'; }
  const rival = () => Number(new FormData($('games-form')).get('rival'));
  function open() { hangUp(); g = null; $('missile-sky').replaceChildren(); $('missile-start').textContent = rival() ? 'Play the computer' : 'Two on this screen'; if (!dialog.open) dialog.showModal(); note('Missile Launch', 'Hide your king behind the wall. Launch at theirs. Each miss tells you how many king moves away you were. You have 3 rounds!'); }
  function close() { clearTimeout(timer); hangUp(); g = null; if (dialog.open) dialog.close(); best(); }
  $('open-missile').addEventListener('click', open); $('missile-start').addEventListener('click', () => { if (net) hangUp(); const who = rival(); begin(who ? 'cpu' : 'two', who || 1, 1); });
  $('missile-go').addEventListener('click', press); $('missile-close').addEventListener('click', close); $('missile-host').addEventListener('click', host); $('missile-join').addEventListener('submit', event => { event.preventDefault(); join($('missile-input').value); });
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); }); $('go-games').addEventListener('click', best);
  // Coordinates can be typed: a letter, a number, then Enter.
  dialog.addEventListener('keydown', event => {
    if (!g || event.target.closest('input') || event.ctrlKey || event.metaKey || event.altKey || g.phase !== 'aim' && g.phase !== 'place') return; const key = event.key.toLowerCase(), column = 'abcd'.indexOf(key), row = '1234'.indexOf(key);
    if (key.length === 1 && column >= 0) { letter = column; say($('missile-say').textContent, `${key.toUpperCase()}… now a number from 1 to 4.`); }
    else if (key.length === 1 && row >= 0 && letter >= 0) { const at = row * SIZE + letter; if (g.phase === 'aim' && g.shots[g.view].some(s => s.at === at)) return say($('missile-say').textContent, `${label(at)} was already hit. Pick another one.`); picked = at; letter = -1; Sound.play('select'); paint(); dialog.focus(); }
    else if (key === 'enter' && picked >= 0 && !event.repeat && event.target !== $('missile-go') && event.target !== $('missile-close')) { event.preventDefault(); press(); }
  });
  // A link from a friend opens the game and joins.
  const invited = /^#missile-([A-Z0-9]{8})$/i.exec(location.hash); if (invited) setTimeout(() => { history.replaceState(null, '', location.pathname + location.search); window.show('games'); open(); $('missile-input').value = invited[1].toUpperCase(); join(invited[1]); }, 300);
  return { label, far, left, guess, judge, fresh, open, close, host, join, get game() { return g; }, get net() { return net; } };
})();
