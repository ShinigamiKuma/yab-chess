// The movement test room: decks to jump on, dummies to hit, and rivals to roll through. Nobody can lose here.
(() => {
  const node = id => document.getElementById(id), dialog = node('brawl');
  const make = (tag, props = {}, ...children) => { const made = Object.assign(document.createElement(tag), props); made.append(...children); return made; };
  const stage = {
    id: 'room', room: true, kind: 'fight', name: 'Movement Room', level: 1, length: 1000, par: 0, xp: 0, waves: [], crates: [],
    decks: [[190, 64, 28], [300, 56, 46], [405, 64, 28]],
    spots: [{ kind: 'd', x: 120 }, { kind: 'd', x: 540 }, { kind: 'p', x: 740 }, { kind: 'g', x: 860 }, { kind: 'b', x: 930 }]
  };
  let room;
  // Takes the room's part of the saved progress. Runs again when another player signs in.
  function load() {
    const saved = progress.room;
    room = progress.room = { old: saved?.old === true, rivals: saved?.rivals !== false, tune: Move.load(saved?.tune), ...Combos.load(saved), five: true };
    if (!saved?.five) room.length = 5; // Five presses are the normal finish now.
    if (room.tune.run === 118) room.tune.run = 120; // The normal speed is now two whole pixels per picture on a 60 Hz screen.
  }
  load();
  const fighters = Object.entries(Combos.pieces).map(([piece, { name }]) => { const button = make('button', { type: 'button' }, make('canvas', { width: 17, height: 22 }), make('b', { textContent: name })); button.dataset.piece = piece; button.addEventListener('click', () => { room.piece = piece; save(); paint(); }); return button; });
  node('room-fighters').append(...fighters);
  const sizes = Combos.lengths.map(length => { const button = make('button', { type: 'button', textContent: length }); button.addEventListener('click', () => { room.length = length; save(); paint(); }); return button; });
  node('room-length').append(make('span', { textContent: 'Finish length' }), ...sizes);
  function paint() {
    const story = Boolean(Quest.game && !Quest.game.stage.room), known = level => Quest.level() >= level && !room.old, piece = Combos.pieces[room.piece];
    node('room-moves').textContent = room.old ? 'Moves: Old' : 'Moves: New';
    node('room-rivals').textContent = room.rivals ? 'Enemies: On' : 'Enemies: Off';
    dialog.querySelector('[data-act=roll]').disabled = room.old;
    node('try-level').value = room.level; node('try-level-now').textContent = room.level;
    for (const button of fighters) { button.setAttribute('aria-pressed', button.dataset.piece === room.piece); const c = button.querySelector('canvas').getContext('2d'); c.clearRect(0, 0, 17, 22); c.drawImage(Fighters.kit.icon(button.dataset.piece.toUpperCase()), 0, 0); }
    node('room-about').textContent = piece.name + ': ' + piece.about + '.';
    const row = (name, how, about, level, pick) => { const item = make('li', { className: known(level) ? '' : 'locked' }, make('b', { textContent: name }), how, make('small', { textContent: known(level) ? about : room.old ? 'Needs Moves: New' : 'Learned at level ' + (story ? Math.max(1, level - Quest.AHEAD) : level) })); if (pick) item.append(pick); return item; };
    node('room-list').replaceChildren(...Combos.book[room.piece].map(move => {
      const how = make('span', { className: 'recipe', innerHTML: [...move.keys].map(k => '<i>' + Quest.sign4(k) + '</i>').join('') }), on = room.picks[room.piece] === move.id, pick = make('button', { type: 'button', textContent: on ? 'On Quick' : 'Put on Quick', disabled: !room.card || !known(move.level) });
      how.setAttribute('role', 'img'); how.setAttribute('aria-label', Quest.spoken(move.keys)); pick.setAttribute('aria-pressed', on); pick.setAttribute('aria-label', 'Put ' + move.name + ' on the quick card');
      pick.addEventListener('click', () => { room.picks[room.piece] = move.id; save(); paint(); [...node('room-list').querySelectorAll('button')].find(button => button.getAttribute('aria-pressed') === 'true')?.focus({ preventScroll: true }); });
      return row(move.name, how, move.about, move.level, pick);
    }), row('Final moves: ' + piece.final + ' or ' + Finishers.list[room.piece].name, make('span', { textContent: 'FINISH' }), 'Link two different combos, or knock someone out with one. Time slows down: enter the random row, and one of the two plays.', Combos.levels.final), row('Block', make('span', { textContent: 'Hold BLOCK' }), 'Stops most of a hit, from both sides. It uses up your breath.', 1), row('Parry', make('span', { textContent: 'BLOCK just in time' }), 'No pain, and they are stunned. Three in a row blast everyone away.', 1), row('Double Jump', make('span', { textContent: 'Jump twice' }), 'A somersault in midair.', Combos.levels.double), row('Barrel Roll', make('span', { textContent: 'Roll in the air' }), 'Dodge anything without landing. Tap down twice, or use ROLL.', Combos.levels.airroll));
    const keys = document.body.dataset.input === 'keys'; node('room-hint').textContent = (keys ? 'A/D means left or right'.replace('A/D', Controls.name(Controls.keys().L) + '/' + Controls.name(Controls.keys().R)) : 'The double arrow means left or right') + ': every combo works both ways. Tap a side twice and hold it to run.';
    sizes.forEach((button, i) => { button.setAttribute('aria-pressed', Combos.lengths[i] === room.length); button.setAttribute('aria-label', Combos.lengths[i] + ' presses'); });
    node('room-prices').textContent = 'You have ' + Coins.have().toLocaleString('en-US') + ' coins. ' + Combos.ranks[room.length].name[0] + Combos.ranks[room.length].name.slice(1).toLowerCase() + ' pays ' + Coins.final(room.length, 1) + ', or ' + Coins.final(room.length, 0) + ' without a mistake.'; [piece.final, Finishers.list[room.piece].name].forEach((name, i) => { const button = node('room-demo').children[i]; button.textContent = 'Watch: ' + name; button.disabled = room.old; });
    node('room-card').textContent = 'Quick card: ' + (room.card ? 'On' : 'Off'); node('room-card').setAttribute('aria-pressed', room.card);
    node('room-save').textContent = Vault.player ? 'Playing as ' + Vault.player + ' · Save' : 'Guest · Sign in or save';
    Quest.dress();
    // An earned finish comes first, so the previews wait for it.
    for (const button of node('room-demo').children) button.disabled = room.old || Boolean(Quest.game?.final || Quest.game?.chance || Quest.game?.reel);
    [...node('room-reel').children].forEach((button, i) => { const { reel, final, chance } = Quest.game || {}; button.disabled = room.old || !reel && Boolean(final || chance); button.hidden = Boolean(reel && i); if (!i) button.textContent = reel ? 'Stop the demo' : 'Show every ' + piece.name + ' move'; });
    for (const id in Move.sliders) { node('tune-' + id).value = room.tune[id]; node('tune-' + id + '-now').textContent = Math.round(room.tune[id] / Move.sliders[id].normal * 100) + '%'; }
  }
  // Back to the game, so Space jumps instead of pressing the button again.
  const change = work => () => { work(); save(); paint(); dialog.focus(); };
  node('room-moves').addEventListener('click', change(() => { room.old = !room.old; Quest.settle(); }));
  node('room-rivals').addEventListener('click', change(() => { room.rivals = !room.rivals; }));
  node('room-tune').addEventListener('click', () => Quest.pause());
  node('room-card').addEventListener('click', () => { room.card = !room.card; save(); paint(); });
  dialog.addEventListener('repaint', paint);
  node('room-tuning').prepend(...Object.entries(Move.sliders).map(([id, { name, low, high }]) => {
    const label = document.createElement('label'), now = document.createElement('output'), slide = Object.assign(document.createElement('input'), { type: 'range', id: 'tune-' + id, min: low, max: high });
    now.id = 'tune-' + id + '-now'; now.htmlFor = slide.id;
    slide.addEventListener('input', () => { room.tune[id] = Number(slide.value); save(); paint(); });
    label.append(name, slide, now); return label;
  }));
  node('room-reset').addEventListener('click', () => { room.tune = Move.load(); save(); paint(); });
  node('try-level').addEventListener('input', () => { room.level = Number(node('try-level').value); save(); paint(); });
  dialog.classList.add('room');
  paint();
  [...node('room-demo').children].forEach((button, i) => button.addEventListener('click', () => Quest.demo(i)));
  [...node('room-reel').children].forEach((button, i) => button.addEventListener('click', () => Quest.reel(i === 1)));
  node('room-world').addEventListener('click', () => node('brawl-leave').click());
  node('go-room').addEventListener('click', () => { Quest.start(-1, stage); paint(); });
  node('room-save').addEventListener('click', () => Vault.open());
  let owner = '';
  // Someone else's progress comes in. A match or stage that was being played belonged to the last player, so it ends without saving.
  function apply(data) {
    const other = !Vault.player || Vault.player !== owner, live = other && match;
    if (live) { matchId++; match = null; for (const id of ['promotion', 'paused', 'result', 'ask']) if (node(id).open) node(id).close(id === 'ask' ? 'no' : 'resume'); }
    adopt(data); load(); Quest.settle(); paint(); Story.refresh();
    if (live) title();
    if (other && Quest.game && !Quest.game.stage.room) node('brawl-leave').click();
  }
  Vault.init({ store, read: () => progress, apply, changed() { owner = Vault.player; paint(); paintTitle(); showPlayer(); if (document.body.dataset.screen === 'player') openPlayer(); if (Quest.game && !Quest.game.paused) Quest.pause(); } }).catch(() => {}).then(() => {
    // The game opens on its menu. `?room` goes straight to the practice room, for the tests.
    if (!new URLSearchParams(location.search).has('room')) { paint(); setTimeout(() => { if (Story.wanted && !node('vault')?.open) Story.open(); }, 60); return; }
    Quest.open(); Quest.start(-1, stage); paint();
    // Wait while someone types their password.
    setTimeout(() => { if (node('vault')?.open) Quest.pause(); }, 60);
  });
})();
