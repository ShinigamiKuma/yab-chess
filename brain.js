// Brain games: ten seconds, two players, the same questions for both. Whoever gets the most right wins.
// Math Rush: add and subtract. Opposite Swipe: go the other way than the arrow.
// They run from the Mini Games screen, against the computer or two on one screen, and as Chaos Mode duels in a chess match.
const Brain = (() => {
  const $ = id => document.getElementById(id), dialog = $('brain'), LONG = 10, ways = 'UDLR', against = { U: 'D', D: 'U', L: 'R', R: 'L' }, other = side => side === 'w' ? 'b' : 'w';
  const games = {
    math: { name: 'Math Rush', rule: 'Add and subtract. Most right answers in 10 seconds wins.', hold: .6, pace: [2.3, 1.7, 1.15] },
    swipe: { name: 'Opposite Swipe', rule: 'Go the other way! Arrow left: swipe right. Arrow up: swipe down. Most in 10 seconds wins.', hold: .45, pace: [1, .75, .55] }
  };
  const pays = [2, 4, 6], wayKeys = { w: { w: 'U', s: 'D', a: 'L', d: 'R' }, b: { arrowup: 'U', arrowdown: 'D', arrowleft: 'L', arrowright: 'R' } }, digits = { w: ['1', '2', '3', '4'], b: ['7', '8', '9', '0'] };
  let play = null, frame = 0;

  // --- The questions. No drawing here, so tests can check them. They get harder as you go. ---
  function sum(n, random = Math.random) {
    const whole = (low, high) => low + Math.floor(random() * (high - low + 1)), most = n < 4 ? 10 : n < 9 ? 20 : 50, minus = random() < .5;
    let a = whole(2, most - 2), b = whole(1, Math.min(most - a, 20)); if (minus) { a += b; if (random() < .5 && a - b > 0) b = a - b; }
    const right = minus ? a - b : a + b, picks = [right];
    for (const off of [1, -1, 2, -2, 10, -10, 3, -3].sort(() => random() - .5)) if (picks.length < 4 && right + off >= 0) picks.push(right + off);
    return { text: a + (minus ? ' − ' : ' + ') + b, right, picks: picks.sort(() => random() - .5) };
  }
  function arrow(last, random = Math.random) { const free = [...ways].filter(way => way !== last), way = free[Math.floor(random() * free.length)]; return { way, right: against[way] }; }
  // Both sides get the same row, made as they reach it.
  function ask(n) { const { row, game } = play; while (row.length <= n) row.push(game === 'math' ? sum(row.length) : arrow(row.at(-1)?.way)); return row[n]; }

  // --- Drawing ---
  const picture = way => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${Fight.signs[way][1]}"/></svg>`, wordOf = way => Fight.signs[way][0].toLowerCase(), isYou = side => play.you === 'both' || play.you === side;
  const half = side => $('brain-' + (play.you === 'both' ? side : side === play.you ? 'w' : 'b'));
  function show(side) {
    const area = half(side), run = play.run[side], item = ask(run.n), box = area.querySelector('.ask'), picks = area.querySelector('.picks'), live = play.phase === 'race';
    area.querySelector('strong').textContent = run.score;
    box.innerHTML = live ? play.game === 'math' ? item.text : picture(item.way) : ''; box.setAttribute('aria-label', !live ? '' : play.game === 'math' ? item.text.replace('−', 'minus') : 'Arrow ' + wordOf(item.way));
    picks.hidden = play.game !== 'math' || !isYou(side);
    [...picks.children].forEach((button, i) => { button.firstChild.textContent = live && item.picks ? item.picks[i] : ''; button.lastChild.textContent = digits[play.you === 'both' ? side : 'w'][i]; });
  }
  function flash(side, good) { const area = half(side); area.classList.remove('good', 'bad'); void area.offsetWidth; area.classList.add(good ? 'good' : 'bad'); }

  // --- Playing ---
  function answer(side, value) {
    if (!play || play.phase !== 'race' || play.age < play.run[side].stun) return;
    const run = play.run[side], good = value === ask(run.n).right;
    if (good) { run.score++; run.n++; } else { run.slips++; run.stun = play.age + games[play.game].hold; }
    flash(side, good); if (isYou(side)) { Sound.play(good ? 'jab' : 'nope', run.score % 6); navigator.vibrate?.(good ? 10 : 40); }
    show(side); if (play.extra && good) finish(side);
  }
  function rival(side) {
    const run = play.run[side]; if (play.age < run.next || play.age < run.stun) return;
    const pace = games[play.game].pace[play.level - 1]; run.next = play.age + pace * (.7 + Math.random() * .6);
    answer(side, Math.random() < [.2, .12, .05][play.level - 1] ? null : ask(run.n).right);
  }
  function finish(winner) {
    const { run } = play; play.phase = 'over'; play.winner = winner; play.age = 0; Sound.play(isYou(winner) ? 'win' : 'lose');
    const name = play.you === 'both' ? (winner === 'w' ? 'White wins!' : 'Black wins!') : winner === play.you ? 'You win!' : 'Your rival wins'; let more = run[winner].score + ' to ' + run[other(winner)].score + '.';
    if (play.practice) {
      if (play.you !== 'both') {
        const bests = progress.brain = progress.brain && typeof progress.brain === 'object' ? progress.brain : {}, mine = run.w.score, best = mine > (Number(bests[play.game]) || 0), coins = winner === 'w' ? pays[play.level - 1] : 0;
        if (best) bests[play.game] = mine; if (coins) Coins.pay(coins); else save();
        more += (best ? ' New best!' : '') + (coins ? ' +' + coins + ' coins.' : '');
      }
      note(name, more, 'Play again'); $('brain-go').focus();
    } else { play.wait = 1.6; note(name, more, ''); }
  }
  function note(title, text, go) { $('brain-note').hidden = false; $('brain-title').textContent = title; $('brain-text').textContent = text; $('brain-go').hidden = !go; $('brain-go').textContent = go; }
  function count() { const fresh = () => ({ n: 0, score: 0, slips: 0, stun: 0, next: .5 + Math.random() * .6 }); Object.assign(play, { phase: 'count', age: 0, row: [], extra: false, winner: '', run: { w: fresh(), b: fresh() } }); $('brain-note').hidden = true; dialog.focus(); show('w'); show('b'); }
  function step(seconds) {
    const clock = $('brain-clock'); play.age += seconds;
    if (play.phase === 'count') { const left = Math.ceil(1.8 / .6 - play.age / .6); if (left !== play.left) { play.left = left; if (left > 0) { clock.textContent = left; Sound.play('blip', 1 + (3 - left) * .3); } } if (play.age >= 1.8) { play.phase = 'race'; play.age = 0; play.left = 0; Sound.play('versus'); show('w'); show('b'); } }
    else if (play.phase === 'race') {
      const left = LONG - play.age, { w, b } = play.run; clock.textContent = play.extra ? 'NEXT ONE WINS' : Math.max(0, Math.ceil(left)); clock.classList.toggle('late', left < 3); $('brain-time').style.scale = Math.max(0, left / LONG) + ' 1';
      if (play.you !== 'both') { rival(other(play.you)); if (play?.phase !== 'race') return; }
      if (left <= 0 && !play.extra) { if (w.score !== b.score) finish(w.score > b.score ? 'w' : 'b'); else { play.extra = true; } }
    } else if (play.phase === 'over' && !play.practice && play.age > play.wait) stop();
  }
  function open(plan) {
    stop();
    return new Promise(done => {
      play = { phase: 'rule', age: 0, row: [], run: { w: { n: 0, score: 0, stun: 0 }, b: { n: 0, score: 0, stun: 0 } }, ...plan, done };
      dialog.dataset.game = plan.game; dialog.classList.toggle('shared', plan.you === 'both'); dialog.setAttribute('aria-label', games[plan.game].name);
      const best = Number(progress.brain?.[plan.game]) || 0;
      for (const side of ['w', 'b']) { const area = half(side); area.classList.remove('good', 'bad'); area.querySelector('h3').textContent = plan.names?.[side] || (plan.you === 'both' ? side === 'w' ? 'White' : 'Black' : side === plan.you ? 'You' : 'Rival'); show(side); }
      $('brain-clock').textContent = games[plan.game].name; $('brain-clock').classList.remove('late'); $('brain-time').style.scale = '1 1'; $('brain-skip').textContent = plan.practice ? 'Close' : 'Skip';
      dialog.showModal();
      note(games[plan.game].name, games[plan.game].rule + (best && plan.practice && plan.you !== 'both' ? ' Your best is ' + best + '.' : ''), 'Start'); $('brain-go').focus();
      let last = performance.now(); cancelAnimationFrame(frame);
      const tick = now => { if (!play) return; frame = requestAnimationFrame(tick); const seconds = Math.min(.1, Math.max(0, (now - last) / 1000)); last = now; step(seconds); }; frame = requestAnimationFrame(tick);
    });
  }
  function stop() { if (!play) return; const { done, winner = '' } = play; play = null; cancelAnimationFrame(frame); if (dialog.open) dialog.close(); done(winner); }

  // --- Fingers, mouse and keys ---
  for (const slot of ['w', 'b']) {
    const area = $('brain-' + slot), side = () => play.you === 'both' ? slot : slot === 'w' ? play.you : null, picks = area.querySelector('.picks'); let from = null;
    for (let i = 0; i < 4; i++) { const button = document.createElement('button'); button.type = 'button'; button.append(document.createElement('b'), document.createElement('kbd')); const go = () => play?.phase === 'race' && side() && answer(side(), ask(play.run[side()].n).picks[i]); button.addEventListener('pointerdown', event => { event.preventDefault(); go(); }); button.addEventListener('click', event => { if (!event.detail) go(); }); picks.append(button); }
    area.addEventListener('pointerdown', event => { if (play?.game === 'swipe' && side()) { from = { id: event.pointerId, x: event.clientX, y: event.clientY }; try { area.setPointerCapture(event.pointerId); } catch { /* It still works. */ } } });
    // Without this a phone takes a swipe for a page fling, and then ignores the next tap.
    area.addEventListener('touchstart', event => { if (play?.game === 'swipe') event.preventDefault(); }, { passive: false });
    area.addEventListener('pointermove', event => {
      if (!play || !from || from.id !== event.pointerId) return; let x = event.clientX - from.x, y = event.clientY - from.y; if (Math.hypot(x, y) < 28) return;
      // On an upright phone the far player's half is upside down, and so is their swipe.
      if (getComputedStyle(area).rotate === '180deg') { x = -x; y = -y; }
      from = null; answer(side(), Math.abs(x) > Math.abs(y) ? x > 0 ? 'R' : 'L' : y > 0 ? 'D' : 'U');
    });
    for (const end of ['pointerup', 'pointercancel']) area.addEventListener(end, () => { from = null; });
  }
  dialog.addEventListener('keydown', event => {
    if (!play || event.repeat || play.phase !== 'race') return; const key = event.key.toLowerCase(), both = play.you === 'both';
    for (const slot of ['w', 'b']) { const side = both ? slot : play.you, value = play.game === 'math' ? ask(play.run[side].n).picks[digits[slot].indexOf(key)] : wayKeys[slot][key]; if (value === undefined || !both && slot === 'b' && play.game === 'math') continue; event.preventDefault(); answer(side, value); return; }
  });
  $('brain-go').addEventListener('click', count); $('brain-skip').addEventListener('click', stop);
  dialog.addEventListener('cancel', event => { event.preventDefault(); stop(); });

  // --- The Mini Games screen ---
  function paint() { for (const game in games) { const best = Number(progress.brain?.[game]) || 0; $('best-' + game).textContent = best ? 'Your best: ' + best : 'No best yet'; } }
  $('go-games').addEventListener('click', () => { paint(); window.show('games'); $('games').scrollTop = 0; });
  for (const button of document.querySelectorAll('[data-brain]')) button.addEventListener('click', async () => { const form = new FormData($('games-form')), who = form.get('rival'); await open({ game: button.dataset.brain, practice: true, you: who === '0' ? 'both' : 'w', level: Number(who) || 1 }); paint(); });
  // A duel in a chess match. Like every duel it only gives crowd points. The capture always stands.
  async function duel({ game, attacker, piece, taken, level, done }) {
    const names = { [attacker]: capital(pieceNames[piece.toLowerCase()]), [other(attacker)]: capital(pieceNames[taken.toLowerCase()]) }, winner = await open({ game, you: level ? match.human : 'both', level: Math.min(3, level || 1), names });
    if (winner) { crowd[winner] += clashPoints[taken.toLowerCase()]; paintChaos(); } done(winner);
  }
  return { games, sum, arrow, open, stop, duel, answer, ask, get play() { return play; } };
})();
