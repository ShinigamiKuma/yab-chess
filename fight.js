// Fight Cam: a capture cuts to a brawl. Both sides get the same row of symbols, and whoever enters it
// first lands the super. The capture has already been committed, so a fight only awards crowd points.
// fighters.js draws it. game.js decides when one starts.
const Fight = (() => {
  const node = id => document.getElementById(id), dialog = node('fight'), view = node('fight-view');
  // Up, down, left, right, then triangle, cross, square, circle in a diamond.
  const signs = {
    U: ['Up', 'M12 3 21 13H15.5V21H8.5V13H3z'], D: ['Down', 'M12 21 21 11H15.5V3H8.5V11H3z'], L: ['Left', 'M3 12 13 3V8.5H21V15.5H13V21z'], R: ['Right', 'M21 12 11 3V8.5H3V15.5H11V21z'],
    T: ['Triangle', 'M12 2.5 22.5 21H1.5z'], X: ['Cross', 'M5.5 2 12 8.5 18.5 2 22 5.5 15.5 12 22 18.5 18.5 22 12 15.5 5.5 22 2 18.5 8.5 12 2 5.5z'], S: ['Square', 'M3 3H21V21H3z'], O: ['Circle', 'M12 2A10 10 0 1 1 12 22A10 10 0 1 1 12 2z']
  };
  const order = Object.keys(signs), lengths = { p: 3, n: 4, b: 4, r: 5, q: 6 };
  // Alone, the keys come from controls.js. Two people can share a keyboard: W A S D with T F G H, and the arrows with I J K L.
  const keys = { w: { w: 'U', s: 'D', a: 'L', d: 'R', t: 'T', g: 'X', f: 'S', h: 'O' }, b: { arrowup: 'U', arrowdown: 'D', arrowleft: 'L', arrowright: 'R', i: 'T', k: 'X', j: 'S', l: 'O' } };
  const padButtons = { 12: 'U', 13: 'D', 14: 'L', 15: 'R', 3: 'T', 0: 'X', 2: 'S', 1: 'O' };
  const other = side => side === 'w' ? 'b' : 'w';
  const tries = 3;
  let bout = null, frameId = 0, last = 0, mail = {}, held = [];

  // Both devices build the same row from the same seed.
  function sequence(seed, size) {
    const row = [];
    let n = seed >>> 0;
    while (row.length < size) {
      n = Math.imul(n ^ n >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 >>> 0;
      const sign = order[(n >>> 9) % 8];
      if (sign !== row.at(-1)) row.push(sign);
    }
    return row;
  }
  const picture = sign => `<svg class="sign sym ${sign}" viewBox="0 0 24 24" aria-hidden="true"><path d="${signs[sign][1]}"/></svg>`;

  function buildPad(side) {
    const pad = node('fight-' + side).querySelector('.pad');
    for (const group of [order.slice(0, 4), order.slice(4)]) {
      const box = document.createElement('div');
      box.className = 'diamond';
      for (const sign of group) {
        const button = document.createElement('button');
        button.type = 'button'; button.dataset.sign = sign; button.setAttribute('aria-label', signs[sign][0]);
        button.innerHTML = picture(sign) + '<span class="cap"></span>';
        button.addEventListener('pointerdown', event => { event.preventDefault(); press(padSide(side), sign); });
        // Screen readers and switch controls send a click without a pointer.
        button.addEventListener('click', event => { if (!event.detail) press(padSide(side), sign); });
        box.append(button);
      }
      pad.append(box);
    }
  }
  // Alone or online there is one pad, and it belongs to whichever side you play.
  const padSide = slot => bout?.you === 'both' ? slot : bout?.you;

  const keyOf = (slot, sign) => bout.you === 'both' ? Object.keys(keys[slot]).find(key => keys[slot][key] === sign) : Controls.keys()[sign];
  function dress() {
    const both = bout.you === 'both';
    dialog.classList.toggle('shared', both);
    node('fight-b').hidden = !both;
    for (const slot of both ? ['w', 'b'] : ['w']) {
      const area = node('fight-' + slot);
      area.querySelector('.inputs').style.setProperty('--n', bout.size);
      area.querySelector('.inputs').innerHTML = bout.row.map(sign => `<li>${picture(sign)}${Controls.cap(keyOf(slot, sign), sign)}<i></i><i></i></li>`).join('');
      area.querySelectorAll('button').forEach(button => { button.lastChild.outerHTML = Controls.cap(keyOf(slot, button.dataset.sign), button.dataset.sign); });
    }
    node('fight-help').textContent = both ? 'Same combo for both. First to finish wins. Three mistakes break it!' : document.body.dataset.input === 'keys' ? 'Press the keys you see, left to right. Three mistakes break the combo!' : 'Tap the combo in order. Three mistakes break it!';
    node('fight-help').hidden = !bout.first && !bout.practice;
    showRow();
  }
  function showRow() {
    const both = bout.you === 'both', live = bout.phase === 'race';
    dialog.dataset.phase = bout.phase;
    for (const slot of both ? ['w', 'b'] : ['w']) {
      const side = padSide(slot), mine = bout.run[side], rival = bout.run[other(side)], area = node('fight-' + slot);
      area.classList.toggle('stunned', live && mine.stun > bout.age);
      [...area.querySelector('.inputs').children].forEach((item, i) => {
        item.className = i < mine.i ? 'done' : i === mine.i && live ? 'now' : '';
        item.children[2].className = i < mine.i ? side : ''; item.children[3].className = i < rival.i ? other(side) : '';
      });
      const left = Math.max(0, tries - mine.slips), hearts = area.querySelector('.tries');
      hearts.textContent = '♥'.repeat(left) + '♡'.repeat(tries - left); hearts.setAttribute('aria-label', left + ' mistakes left');
      area.querySelector('.inputs').setAttribute('aria-label', 'Combo: ' + bout.row.map(sign => signs[sign][0]).join(', ') + '. ' + mine.i + ' done');
    }
  }

  const report = () => { if (bout.send) { const { i, done, out } = bout.run[bout.you]; bout.send({ n: bout.n, i, done, out }); } };
  function press(side, sign) {
    if (!bout || bout.watch || bout.phase !== 'race' || !side) return;
    const run = bout.run[side];
    if (run.done !== null || run.out || run.stun > bout.age) return;
    const hit = sign === bout.row[run.i];
    if (hit) run.i++; else { run.stun = bout.age + .38; if (++run.slips >= tries) { run.out = true; run.outAt = bout.age; Sound.play('lose'); } }
    bout.events.push({ at: bout.age, side, hit, n: run.i });
    Sound.play(hit ? 'jab' : 'nope', run.i);
    if (bout.you === side) navigator.vibrate?.(hit ? 12 : 40);
    if (run.i === bout.size) run.done = Math.round(bout.age * 1000);
    if (side === bout.you) report();
    showRow(); settle();
  }

  // Online, each device times its own race. The faster time wins, however slow the connection is.
  function settle() {
    if (!bout || bout.phase !== 'race') return;
    const { run, attacker, send, you } = bout, now = bout.age * 1000;
    if (!send) {
      const winner = ['w', 'b'].find(side => run[side].done !== null), broke = ['w', 'b'].find(side => run[side].out);
      if (winner) win(winner);
      // A broken combo stays on screen for a moment before the other side cashes in.
      else if (broke) { if (bout.age > run[broke].outAt + .8) win(other(broke)); }
      else if (bout.age > bout.limit) win(run.w.i === run.b.i ? attacker : run.w.i > run.b.i ? 'w' : 'b');
      return;
    }
    const mine = run[you], theirs = run[other(you)];
    if (mine.done === null && !mine.out && (bout.age > bout.limit || theirs.done !== null && now > theirs.done)) { mine.out = true; mine.outAt = bout.age; report(); }
    if (mine.done !== null && theirs.done !== null) win(mine.done === theirs.done ? attacker : mine.done < theirs.done ? you : other(you));
    // Both can fail at nearly the same moment, so wait briefly for the other device before deciding.
    else if (mine.out) { if (theirs.done !== null) win(other(you)); else if (theirs.out) win(attacker); else if (bout.age > mine.outAt + .8) win(other(you)); }
    else if (theirs.out || mine.done !== null && now > mine.done + 4500) win(you);
  }
  function win(side) {
    const { attacker, letters, left } = bout;
    Object.assign(bout, { phase: 'super', age: 0, winner: side, heard: 0 });
    bout.show = { hero: letters[side], foe: letters[other(side)], mirror: side !== left, clean: side === attacker, quick: letters[other(attacker)].toLowerCase() === 'p', arena: bout.arena, seed: bout.seed, edge: 0 };
    // Every piece has two special moves. The seed picks one, so both screens of an online match show the same.
    bout.second = bout.show.clean && (bout.seed >>> 4) % 10 < (bout.show.quick ? 2 : 5);
    bout.length = bout.second ? Finishers.time(letters[side].toLowerCase()) : Fighters.superTime(bout.show); bout.cues = bout.second ? Finishers.cues(letters[side].toLowerCase()) : superCues(bout.show);
    showRow();
  }
  function superCues({ hero, clean, quick }) {
    const lead = quick ? .45 : .85, hit = lead + Fighters.strikes[hero.toLowerCase()], cues = [[0, 'power'], [lead, 'windup'], [hit, 'smash', 1.7], [hit + .2, 'cheer', 2], ...(clean ? [] : [[hit + 1.62, 'smash', 1], [hit + 1.7, 'boo']])];
    if (hero.toLowerCase() === 'q') for (let i = 0; i < 4; i++) cues.push([lead + .2 + i * .2, 'jab', i + 2]);
    return cues.sort((a, b) => a[0] - b[0]);
  }

  function rivalTurn() {
    const run = bout.run[other(bout.you)];
    if (bout.age < run.next || run.done !== null || run.out) return;
    const wrong = Math.random() < .13 - bout.skill * .1, pace = (1.02 - bout.skill * .56) * (.75 + Math.random() * .5);
    press(other(bout.you), wrong ? 'none' : bout.row[run.i]);
    if (!bout) return;
    run.next = bout?.age + pace + (wrong ? .4 : 0);
  }
  // Game controllers: the first belongs to you, or to White when two people share a screen.
  function readControllers() {
    (navigator.getGamepads?.() || []).forEach((pad, slot) => {
      if (!pad) return;
      for (const [button, sign] of Object.entries(padButtons)) { const down = pad.buttons[button]?.pressed, id = slot + ':' + button; if (down && !held[id]) { Controls.use('pad'); press(bout?.you === 'both' ? slot ? 'b' : 'w' : bout?.you, sign); } held[id] = down; }
    });
  }

  function step(seconds) {
    bout.age += seconds; bout.time += seconds;
    if (bout.watch) { while (bout.cues[bout.heard]?.[0] <= bout.age) Sound.play(...bout.cues[bout.heard++].slice(1)); if (bout.age >= bout.length) stop(); return; }
    if (bout.phase === 'intro' && !bout.woken && bout.age > .3) { bout.woken = 1; Sound.play('castle'); }
    if (bout.phase === 'intro' && bout.woken === 1 && bout.age > .68) { bout.woken = 2; Sound.play('smash', .9); }
    if (bout.phase === 'intro' && bout.age >= bout.wait) { bout.phase = 'race'; bout.age = 0; Sound.play('versus'); showRow(); }
    else if (bout.phase === 'race') { if (!bout.send && bout.you !== 'both') rivalTurn(); settle(); if (!bout || bout.phase !== 'race') return; const stunned = Object.values(bout.run).some(run => run.stun > bout.age); if (stunned !== bout.stunned) { bout.stunned = stunned; showRow(); } }
    else if (bout.phase === 'super') { while (bout.cues[bout.heard]?.[0] <= bout.age) Sound.play(...bout.cues[bout.heard++].slice(1)); if (bout.age >= bout.length) stop(); }
  }
  function draw() {
    const shared = bout.you === 'both' && innerHeight > innerWidth, edge = innerHeight > innerWidth && !shared && !bout.watch ? 40 : 0;
    dialog.classList.toggle('wide', !edge);
    Fighters.paint(view, edge, bout.time, bout.calm, () => {
      if (bout.watch) return bout.watch(bout.from + bout.age * bout.rate);
      if (bout.phase === 'super' && bout.second) return Finishers.draw(bout.show.hero.toLowerCase(), { ...bout.show, edge }, Math.min(bout.age, bout.length - .01));
      if (bout.phase === 'super') return Fighters.superMove({ ...bout.show, edge }, bout.age);
      return Fighters.race({ ...bout, edge });
    });
  }
  function frame(now) {
    if (!bout) return;
    frameId = requestAnimationFrame(frame);
    readControllers();
    // A locked phone or slow frame pauses the fight instead of deciding it.
    const seconds = Math.min(.1, Math.max(0, (now - last) / 1000));
    last = now;
    step(seconds);
    if (bout) draw();
  }
  function open(next) {
    stop();
    return new Promise(done => {
      bout = { phase: 'intro', age: 0, time: 0, heard: 0, winner: '', cues: [], calm: progress.settings.calm, ...next, done };
      held = [];
      dialog.classList.toggle('watching', Boolean(bout.watch)); dialog.dataset.phase = bout.phase; if (bout.watch) dialog.classList.remove('shared');
      dialog.setAttribute('aria-label', bout.watch ? 'Cutscene' : 'Capture fight');
      if (!bout.watch) dress();
      dialog.showModal(); dialog.focus();
      last = performance.now(); cancelAnimationFrame(frameId); frameId = requestAnimationFrame(frame);
    });
  }
  // Ends whatever is showing. A fight stopped before it was decided has no winner.
  function stop() {
    if (!bout) return;
    const { done, winner, run, you } = bout;
    bout = null; cancelAnimationFrame(frameId);
    if (dialog.open) dialog.close();
    done({ winner, time: run?.[you]?.done ?? null });
  }
  function skip() {
    if (!bout) return;
    if (bout.send && bout.phase !== 'super') { bout.run[bout.you].out = true; report(); }
    stop();
  }

  buildPad('w'); buildPad('b');
  node('fight-skip').addEventListener('click', skip);
  dialog.addEventListener('pointerdown', () => { if (bout?.watch && bout.age > .4) stop(); });
  dialog.addEventListener('cancel', event => { event.preventDefault(); skip(); });
  dialog.addEventListener('close', () => { if (!dialog.open) stop(); });
  dialog.addEventListener('keydown', event => {
    if (!bout || event.repeat || event.key === 'Escape' || event.key === 'Tab') return;
    if (bout.watch) { if (bout.age > .4) stop(); return; }
    const key = event.key.toLowerCase(), shared = bout.you === 'both', side = shared ? keys.w[key] ? 'w' : keys.b[key] ? 'b' : '' : bout.you, sign = shared ? keys[side]?.[key] : Controls.sign(key);
    if (!sign) return;
    event.preventDefault(); Controls.use('keys');
    press(side, sign);
  });

  const fresh = next => ({ i: 0, done: null, out: false, stun: 0, slips: 0, next });
  return {
    signs, sequence, stop,
    get open() { return Boolean(bout); },
    // plan: attacker, piece, taken, you ('w', 'b' or 'both'), seed, arena, skill 0 to 1, and send and n online.
    start(plan) {
      const { attacker, piece, taken, seed, you } = plan, size = plan.size || lengths[taken.toLowerCase()] || 4, head = .75 + Math.random() * .3;
      const next = { ...plan, size, row: sequence(seed, size), letters: { [attacker]: piece, [other(attacker)]: taken }, left: you === 'b' ? 'b' : 'w', limit: Math.round(6.5 + size * .85), wait: plan.first ? 3.4 : 1.9, run: { w: fresh(head), b: fresh(head) }, events: [] };
      const promise = open(next);
      if (plan.send && mail[plan.n]) { Object.assign(bout.run[other(you)], mail[plan.n]); }
      mail = {};
      return promise;
    },
    // Progress from the other device. It can arrive before this side has opened the fight.
    hear(data) {
      if (!Number.isInteger(data.n) || !Number.isInteger(data.i) || data.i < 0 || data.i > 12) return;
      const done = Number.isInteger(data.done) && data.done > 0 && data.done < 60000 ? data.done : null, news = { i: data.i, done, out: data.out === true };
      if (!bout?.send || bout.n !== data.n) { mail = { [data.n]: news }; return; }
      const run = bout.run[other(bout.you)];
      for (let i = run.i + 1; i <= news.i; i++) bout.events.push({ at: bout.age, side: other(bout.you), hit: true, n: i });
      if (bout.phase === 'race' || bout.phase === 'intro') { Object.assign(run, news, { i: Math.max(run.i, news.i) }); showRow(); settle(); }
    },
    // Shows one of a piece's two special moves, outside a match.
    special(letter, second) {
      const kind = letter.toLowerCase(), show = { hero: letter.toUpperCase(), foe: 'p', mirror: false, clean: true, quick: false, arena: 'dojo', seed: 1, edge: 0 };
      return open({ from: 0, rate: 1, length: second ? Finishers.time(kind) : Fighters.superTime(show), cues: second ? Finishers.cues(kind) : superCues(show), watch: time => second ? Finishers.draw(kind, show, time) : Fighters.superMove(show, time) });
    },
    watch(name, side, kind) {
      const scenes = { storm: { from: 2.85, to: 6.4, rate: 1, cues: [[.65, 'smash', 1.8], [1, 'smash', 1], [1.5, 'rise'], [2.3, 'win']] }, finish: { from: .9, to: 6.7, rate: 1.3, cues: [[.2, 'tension'], [.9, 'combo', 1], [1.2, 'combo', 3], [1.5, 'combo', 5], [1.7, 'smash', 1.5], [3.05, 'smash', 1.8], [3.5, 'cheer', 2]] } }, scene = scenes[name];
      return open({ ...scene, length: (scene.to - scene.from) / scene.rate, watch: time => Fighters[name](time, side, kind) });
    }
  };
})();
