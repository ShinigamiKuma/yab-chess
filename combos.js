// The combo book: four hand-input combos for each chess piece, and the matching of button presses to them.
// Only facts here, so Node can test it. quest.js plays and draws a move from its timeline.
const Combos = (() => {
  // In a recipe: D down, U jump, F a side (the way you want to go), P punch, H hard punch, K kick, L low kick.
  // Presses use the signs from controls.js: S punch, T hard punch, O kick, X low kick.
  const signs = { P: 'S', H: 'T', K: 'O', L: 'X' }, buttons = 'STOX', isButton = k => buttons.includes(k);
  const GAP = .55;     // the longest wait between two presses of one combo, in seconds
  const LINK = 3.5;      // two different combos this close together open the finish
  const CHANCE = 4;  // how long the finish stays open
  const top = 10, lengths = [5, 10, 20, 30], levels = { double: 3, airroll: 5, final: 7 };
  // might: how hard every blow lands. speed: how fast the piece runs.
  const pieces = {
    p: { name: 'Pawn', might: .85, speed: 1.12, final: 'Tiny but Angry', about: 'Small, quick and sneaky' },
    n: { name: 'Knight', might: 1, speed: 1, final: 'L-Shaped Kick', about: 'Leaps and gallops' },
    b: { name: 'Bishop', might: .95, speed: 1.05, final: 'Diagonal Doom', about: 'Dives on a slant, fights from far away' },
    r: { name: 'Rook', might: 1.25, speed: .84, final: 'Castle Crush', about: 'Slow, and hits like a wall' },
    q: { name: 'Queen', might: 1.05, speed: 1.08, final: 'Royal Rage', about: 'Fast, with the longest combos' },
    k: { name: 'King', might: 1.15, speed: .86, final: 'Just One Poke', about: 'Too important to hurry' }
  };
  const heavy = { heavy: true, push: 110, lift: 150 }, wide = { ...heavy, around: true };
  // A timeline, all in seconds from the start:
  //   frames [time, pose]    path [time, steps forward, height]    hits [from, to, reach, power, more]
  //   shots [time, look, numbers]    fx [time, kind, forward, height, more]    slashes [from, to, forward, height, length, angle, color, width]
  //   stay: stops in front of the first rival instead of sliding past
  //   turn: times to turn around    ghost: when copies trail behind    spin: from, to, turns    whirl: a ring around the body
  const book = {
    p: [
      { id: 'shin', stay: true, name: 'Shin Kicker', keys: 'LLP', level: 1, about: 'Three quick kicks at the ankles.', time: .5,
        frames: [[0, 'crouch'], [.05, 'sweep'], [.12, 'crouch'], [.18, 'sweep'], [.25, 'crouch'], [.31, 'sweep2'], [.4, 'brace']], path: [[0, 0, 0], [.35, 26, 0]],
        hits: [[.05, .1, 46, 1.1], [.18, .23, 46, 1.1], [.31, .36, 52, 2.1, heavy]] },
      { id: 'cork', name: 'Pop Gun', keys: 'DFP', level: 2, about: 'Fires a cork across the room.', time: .42, gun: true,
        frames: [[0, 'brace'], [.08, 'aim'], [.34, 'aim'], [.42, 'brace']], path: [[0, 0, 0], [.13, 0, 0], [.2, -10, 0]], shots: [[.12, 'cork', { vx: 330, power: 3.6, heavy: true }]], fx: [[.12, 'spark', 24, 33]] },
      { id: 'head', name: 'Headbutt Hop', keys: 'UFH', level: 4, about: 'Hop, then land head first.', time: .52, ghost: [.1, .34],
        frames: [[0, 'upper'], [.14, 'dive'], [.34, 'dive'], [.42, 'crouch'], [.52, 'brace']], path: [[0, 0, 0], [.16, 20, 40], [.34, 72, 0]], hits: [[.14, .34, 30, 1.8], [.34, .36, 46, 2.6, wide]], fx: [[.34, 'dust', 0, 0]] },
      { id: 'promo', stay: true, name: 'Surprise Promotion', keys: 'PKPH', level: 6, about: 'Turns into a queen for one second.', time: .95, as: ['Q', .12, .84],
        frames: [[0, 'crouch'], [.12, 'win'], [.22, 'punch2'], [.36, 'kick2'], [.5, 'punch2'], [.64, 'upper2'], [.84, 'win'], [.95, 'brace']], path: [[0, 0, 0], [.2, 10, 8], [.64, 40, 8], [.84, 40, 0]],
        hits: [[.2, .22, 60, 1, { around: true }], [.33, .35, 60, 1, { around: true }], [.46, .48, 60, 1, { around: true }], [.64, .66, 74, 3.4, wide]],
        slashes: [[.18, .32, 24, 36, 90, .5, '#ffffff', 5], [.31, .45, -10, 36, 90, -.6, '#ff8ad8', 5], [.44, .58, 24, 36, 90, .1, '#ffffff', 5], [.62, .8, 10, 36, 150, -.9, '#ffe45e', 8]], fx: [[.12, 'ring', 0, 30, { color: '#ffe45e' }], [.12, 'boom', 0, 30, { size: .6 }], [.84, 'dust', 0, 0]] }
    ],
    n: [
      { id: 'leap', name: 'L-Leap', keys: 'DUK', level: 1, about: 'Up, over, and down on their heads.', time: .62, ghost: [.02, .4], rise: true,
        frames: [[0, 'upper'], [.28, 'upper'], [.32, 'dive'], [.42, 'dive'], [.62, 'brace']], path: [[0, 0, 0], [.16, 0, 74], [.3, 62, 74], [.4, 62, 0]], hits: [[.4, .42, 56, 4, wide]], fx: [[.4, 'boom', 0, 8, { size: 1.3, shake: 8 }]] },
      { id: 'charge', name: 'Cavalry Charge', keys: 'DFP', level: 2, about: 'Gallop straight through everyone.', time: .42, ghost: [.04, .36],
        frames: [[0, 'brace'], [.04, 'dash'], [.36, 'dash'], [.42, 'brace']], path: [[0, 0, 0], [.04, 0, 0], [.36, 150, 0]], hits: [[.04, .36, 28, 3.6, heavy]], fx: [[.05, 'dust', -8, 0]] },
      { id: 'rush', name: 'Double Check', keys: 'FFK', level: 4, about: 'Dash through them, then back again.', time: .54, ghost: [.01, .45], turn: [.24, .47],
        frames: [[0, 'dash'], [.2, 'dash'], [.24, 'brace'], [.28, 'dash'], [.45, 'dash'], [.5, 'punch']], path: [[0, 0, 0], [.2, 96, 0], [.25, 96, 0], [.45, 0, 0]], hits: [[.02, .2, 30, 1.7, { push: 10, lift: 50 }], [.26, .45, 32, 2.6, heavy]] },
      { id: 'whirl', name: 'Royal Whirlwind', keys: 'PPLH', level: 6, about: 'Spin and drift. Hits both sides five times.', time: .66, steer: 105, whirl: [0, .62, 46, '#ffe45e', '#ff9d2e'],
        frames: [[0, 'punch2'], [.66, 'punch2']], path: [[0, 0, 0], [.1, 0, 14], [.54, 0, 14], [.64, 0, 0]], hits: [[.07, .08, 54, .9, { around: true, push: 12, lift: 30 }], [.18, .19, 54, .9, { around: true, push: 12, lift: 30 }], [.29, .3, 54, .9, { around: true, push: 12, lift: 30 }], [.4, .41, 54, .9, { around: true, push: 12, lift: 30 }], [.53, .55, 64, 2.6, wide]], fx: [[.53, 'ring', 0, 30, { color: '#ffffff' }]] }
    ],
    b: [
      { id: 'slant', name: 'Diagonal Dive', keys: 'DUP', level: 1, about: 'Up, then down on a slant.', time: .56, ghost: [.2, .4],
        frames: [[0, 'upper'], [.14, 'flip'], [.22, 'dive'], [.4, 'dive'], [.56, 'brace']], path: [[0, 0, 0], [.16, -10, 78], [.22, -6, 78], [.4, 84, 0]], hits: [[.22, .4, 32, 1.4], [.4, .42, 50, 2.8, wide]], fx: [[.4, 'boom', 8, 8, { size: .8, shake: 5 }]] },
      { id: 'beam', name: 'Candle Beam', keys: 'DFH', level: 2, about: 'A bolt of light through the whole line.', time: .55,
        frames: [[0, 'brace'], [.16, 'win'], [.22, 'punch'], [.42, 'punch2'], [.55, 'brace']], path: [[0, 0, 0], [.55, 0, 0]], shots: [[.2, 'beam', { vx: 430, power: 3.5, pierce: true, heavy: true }]], fx: [[.04, 'ring', 0, 40, { color: '#fff0b8' }]] },
      { id: 'cross', stay: true, name: 'Crossfire', keys: 'KLK', level: 4, about: 'Two slashes that make an X.', time: .5,
        frames: [[0, 'brace'], [.09, 'kick'], [.16, 'kick2'], [.25, 'upper'], [.32, 'upper2'], [.5, 'brace']], path: [[0, 0, 0], [.1, 14, 0], [.3, 26, 0]], hits: [[.09, .13, 72, 2], [.25, .29, 76, 2.8, heavy]],
        slashes: [[.07, .24, 38, 36, 120, .72, '#fff0b8', 7], [.23, .42, 38, 36, 130, -.72, '#ffffff', 8]] },
      { id: 'zigzag', name: 'Zigzag', keys: 'PKLH', level: 6, about: 'Three bounces across the board.', time: .86, ghost: [.02, .78], turn: [.36, .8],
        frames: [[0, 'upper'], [.12, 'dive'], [.26, 'crouch'], [.38, 'dive'], [.52, 'crouch'], [.64, 'dive'], [.78, 'dive'], [.86, 'brace']], path: [[0, 0, 0], [.12, 30, 56], [.26, 60, 0], [.38, 70, 56], [.52, 44, 0], [.64, 20, 56], [.78, 0, 0]],
        hits: [[.26, .28, 62, 1.6, { around: true, push: 10, lift: 40 }], [.52, .54, 66, 1.7, { around: true, push: 10, lift: 40 }], [.78, .8, 72, 3, wide]], fx: [[.26, 'dust', 0, 0], [.52, 'dust', 0, 0], [.78, 'boom', 0, 8, { size: 1, shake: 6 }]] }
    ],
    r: [
      { id: 'slam', name: 'Wall Slam', keys: 'DFH', level: 1, about: 'A shoulder charge nobody can stop.', time: .56, safe: .5, ghost: [.12, .36],
        frames: [[0, 'brace'], [.1, 'crouch'], [.14, 'dash'], [.36, 'dash'], [.56, 'brace']], path: [[0, 0, 0], [.12, -8, 0], [.36, 88, 0]], hits: [[.12, .36, 36, 3.6, { heavy: true, push: 190, lift: 90 }]], fx: [[.13, 'dust', -10, 0], [.36, 'dust', 14, 0]] },
      { id: 'drop', name: 'Castle Drop', keys: 'DUH', level: 2, about: 'What goes up must come down.', time: .92, safe: .6,
        frames: [[0, 'crouch'], [.08, 'upper'], [.42, 'win'], [.54, 'fold'], [.92, 'brace']], path: [[0, 0, 0], [.2, 0, 112], [.42, 20, 112], [.54, 20, 0]], hits: [[.54, .56, 76, 4, { ...wide, push: 150, lift: 200 }]], fx: [[.54, 'boom', 0, 8, { size: 1.6, shake: 10 }], [.54, 'dust', 26, 0], [.54, 'dust', -26, 0]] },
      { id: 'brick', name: 'Brick Toss', keys: 'FFP', level: 4, about: 'Pulls out a brick. Throws the brick.', time: .5,
        frames: [[0, 'crouch'], [.1, 'upper'], [.16, 'hammer'], [.3, 'hammer2'], [.5, 'brace']], path: [[0, 0, 0], [.5, 0, 0]], shots: [[.15, 'brick', { vx: 250, vy: 130, y: 46, power: 3.4, heavy: true }]] },
      { id: 'quake', name: 'Earthquake', keys: 'LLHH', level: 6, about: 'Three stomps. Each one reaches further.', time: 1, safe: .3,
        frames: [[0, 'upper'], [.18, 'hammer2'], [.3, 'upper'], [.44, 'hammer2'], [.58, 'upper2'], [.72, 'hammer2'], [1, 'brace']], path: [[0, 0, 0], [.1, 0, 12], [.18, 0, 0], [.32, 0, 16], [.44, 0, 0], [.6, 0, 30], [.72, 0, 0]],
        hits: [[.18, .2, 80, 1.2, { around: true, push: 5, lift: 60 }], [.44, .46, 105, 1.4, { around: true, push: 5, lift: 80 }], [.72, .74, 140, 2.8, { ...wide, lift: 220 }]],
        fx: [[.18, 'dust', 30, 0], [.18, 'dust', -30, 0], [.44, 'boom', 55, 4, { size: .5, shake: 6 }], [.44, 'boom', -55, 4, { size: .5 }], [.72, 'boom', 90, 6, { size: .8, shake: 11 }], [.72, 'boom', -90, 6, { size: .8 }], [.72, 'boom', 0, 6, { size: 1 }]] }
    ],
    q: [
      { id: 'dash', stay: true, name: 'Royal Rush', keys: 'FFP', level: 1, about: 'Four hits before they can blink.', time: .48, ghost: [0, .12],
        frames: [[0, 'dash'], [.08, 'punch'], [.14, 'punch2'], [.18, 'kick'], [.25, 'punch'], [.32, 'upper'], [.4, 'upper2'], [.48, 'brace']], path: [[0, 0, 0], [.1, 58, 0], [.4, 80, 0]],
        hits: [[.06, .1, 44, .8, { push: 8 }], [.15, .18, 48, .8, { push: 8 }], [.23, .26, 48, .8, { push: 8 }], [.32, .35, 52, 1.8, heavy]] },
      { id: 'fan', name: 'Crown Fan', keys: 'DFK', level: 2, about: 'Throws three little crowns.', time: .46,
        frames: [[0, 'brace'], [.1, 'kick2'], [.2, 'kick'], [.46, 'brace']], path: [[0, 0, 0], [.2, -8, 0]], shots: [[.1, 'crown', { vx: 330, y: 20, power: 1.3 }], [.15, 'crown', { vx: 330, y: 36, power: 1.3 }], [.2, 'crown', { vx: 330, y: 52, power: 1.5, heavy: true }]] },
      { id: 'waltz', name: 'Grand Waltz', keys: 'KKPH', level: 4, about: 'One dance. Everyone regrets it.', time: .9, steer: 125, whirl: [0, .84, 50, '#ff8ad8', '#b83a86'],
        frames: [[0, 'win'], [.45, 'kick2'], [.8, 'win'], [.9, 'brace']], path: [[0, 0, 0], [.12, 0, 10], [.72, 0, 10], [.84, 0, 0]],
        hits: [...[.08, .2, .32, .44, .56].map(t => [t, t + .02, 58, .75, { around: true, push: 10, lift: 25 }]), [.72, .74, 68, 2.4, wide]], fx: [[.72, 'ring', 0, 30, { color: '#ff8ad8' }]] },
      { id: 'storm', name: "Queen's Storm", keys: 'PKPKH', level: 6, about: 'Eight cuts and one last word.', time: 1.1, ghost: [0, .8],
        frames: [[0, 'dash'], [.1, 'punch2'], [.2, 'kick2'], [.3, 'upper2'], [.4, 'punch2'], [.5, 'kick2'], [.6, 'upper2'], [.7, 'punch2'], [.8, 'brace'], [.88, 'hammer2'], [1.1, 'brace']], path: [[0, 0, 0], [.1, 60, 0], [.2, 10, 20], [.3, 64, 10], [.4, 4, 0], [.5, 60, 24], [.6, 10, 6], [.7, 50, 0], [.88, 30, 0]],
        hits: [...[.08, .17, .26, .35, .44, .53, .62, .71].map(t => [t, t + .03, 72, .6, { around: true, push: 4 }]), [.88, .9, 90, 3.6, wide]],
        slashes: [...[.06, .15, .24, .33, .42, .51, .6, .69].map((t, i) => [t, t + .16, 20, 36, 120, [.4, -.7, 1.2, 0, -.3, .8, -1.1, .2][i], i % 2 ? '#ffffff' : '#ff8ad8', 5]), [.86, 1.04, 10, 36, 210, -.5, '#ffe45e', 9]], fx: [[.88, 'boom', 20, 30, { size: 1, shake: 8 }]] }
    ],
    k: [
      { id: 'poke', stay: true, name: 'Royal Poke', keys: 'DFP', level: 1, about: 'One finger. That is all.', time: .6,
        frames: [[0, 'idle'], [.2, 'idle'], [.27, 'aim'], [.5, 'aim'], [.6, 'idle']], path: [[0, 0, 0], [.25, 16, 0]], hits: [[.27, .31, 54, 3.8, { heavy: true, push: 280, lift: 90 }]], fx: [[.27, 'spark', 36, 36, { size: 1.6 }]] },
      { id: 'guards', name: 'Guards!', keys: 'DUP', level: 2, about: 'Two pawns run in to help.', time: .55,
        frames: [[0, 'win'], [.2, 'win'], [.28, 'aim'], [.45, 'aim'], [.55, 'idle']], path: [[0, 0, 0], [.55, 0, 0]], shots: [[.12, 'guard', { vx: 210, x: -110, y: 0, power: 1.9, pierce: true }], [.3, 'guard', { vx: 210, x: -120, y: 0, power: 2, pierce: true, heavy: true }]] },
      { id: 'cape', name: 'Cape Sweep', keys: 'LKL', level: 4, about: 'A swish that knocks them flat.', time: .54, whirl: [.04, .5, 52, '#c58bff', '#5a2f8c'],
        frames: [[0, 'crouch'], [.12, 'sweep2'], [.4, 'sweep2'], [.54, 'brace']], path: [[0, 0, 0], [.5, 20, 0]], hits: [[.08, .1, 60, 1, { around: true, push: 6 }], [.21, .23, 60, 1, { around: true, push: 6 }], [.36, .38, 66, 2.3, wide]] },
      { id: 'decree', name: 'Long Live Me', keys: 'PPKH', level: 6, about: 'A golden blast. Heals you a little if it lands.', time: 1, heal: 8,
        frames: [[0, 'idle'], [.3, 'win'], [.5, 'win'], [.54, 'shock'], [.8, 'win'], [1, 'idle']], path: [[0, 0, 0], [.4, 0, 10], [.5, 0, 0]], hits: [[.5, .53, 135, 5.2, { ...wide, push: 180, lift: 220 }]],
        fx: [[.12, 'ring', 0, 40, { color: '#ffe45e' }], [.3, 'ring', 0, 40, { color: '#ffe45e' }], [.5, 'ring', 0, 30, { color: '#ffffff' }], [.5, 'boom', 0, 30, { size: 1.4, shake: 9 }], [.56, 'boom', 60, 20, { size: .6 }], [.56, 'boom', -60, 20, { size: .6 }]] }
    ]
  };
  const byId = {};
  for (const [piece, moves] of Object.entries(book)) for (const move of moves) {
    move.piece = piece; move.keys = [...move.keys].map(k => signs[k] || k).join('');
    // The next combo may start as soon as the last blow is out.
    move.link = Math.min(move.time, Math.max(...(move.hits || []).map(hit => hit[1]), ...(move.shots || []).map(shot => shot[0])) + .06);
    byId[move.id] = move;
  }

  // Does the end of the log spell this recipe? Steps between two buttons do not matter, so you can walk while you punch.
  function spells(log, keys) {
    let i = log.length - 1, next = null;
    for (let j = keys.length - 1; j >= 0; j--) {
      while (i >= 0 && log[i].k !== keys[j] && !isButton(log[i].k) && isButton(keys[j]) && next && isButton(keys[j + 1])) i--;
      if (i < 0 || log[i].k !== keys[j] || next && next.at - log[i].at > GAP) return false;
      // Two sides in a row must be the same side, so turning round to hit is not a combo.
      if (next && keys[j] === 'F' && keys[j + 1] === 'F' && next.way !== log[i].way) return false;
      next = log[i--];
    }
    return true;
  }
  const known = (piece, level) => book[piece].filter(move => level >= move.level);
  // The longest recipe wins.
  const find = (log, moves) => moves.filter(move => spells(log, move.keys)).sort((a, b) => b.keys.length - a.keys.length)[0] || null;
  // How many steps of a recipe are done, for the list on screen.
  function steps(log, now, keys) {
    if (!log.length || now - log.at(-1).at > GAP) return 0;
    for (let n = keys.length - 1; n > 0; n--) if (spells(log, keys.slice(0, n))) return n;
    return 0;
  }
  // Saved choices come from the browser, so anything odd falls back to the normal value.
  const load = (saved = {}) => ({
    piece: Object.hasOwn(pieces, saved?.piece) ? saved.piece : 'n', level: Number.isInteger(saved?.level) && saved.level >= 1 && saved.level <= top ? saved.level : top,
    length: lengths.includes(saved?.length) ? saved.length : 5, card: saved?.card !== false,
    picks: Object.fromEntries(Object.keys(pieces).map(piece => [piece, book[piece].some(move => move.id === saved?.picks?.[piece]) ? saved.picks[piece] : book[piece][0].id]))
  });
  // Longer finishes are a different show: a longer flurry, another color and another name.
  const ranks = { 5: { name: 'FINISH', color: '#ff5f6d', rush: .8 }, 10: { name: 'SUPER', color: '#ffce5a', rush: 1.2 }, 20: { name: 'ULTRA', color: '#7de8ff', rush: 2 }, 30: { name: 'LEGENDARY', color: '#c58bff', rush: 2.8 } };
  // Seconds to enter a finish.
  const limit = size => size * .6;
  return { ranks, pieces, book, byId, known, find, steps, load, limit, isButton, lengths, levels, top, GAP, LINK, CHANCE };
})();
if (typeof module !== 'undefined') module.exports = Combos;
