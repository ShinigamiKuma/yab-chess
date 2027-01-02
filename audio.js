// All sound is synthesized here: arcade effects and a small step sequencer with a tune per arena.
// Browsers only allow sound after the first tap or key press, so unlock() runs from those.
const Sound = (() => {
  let speaker = null;
  // A recorded voice. The music steps back while it talks, and only one voice talks at a time.
  function speak(at, what, take) {
    hush(); const source = context.createBufferSource(), gain = context.createGain(); source.buffer = Voices.sound(context, what, take); gain.gain.value = 1.5; source.connect(gain).connect(effectBus); source.start(at); speaker = source;
    if (on.music) { musicBus.gain.setTargetAtTime(.1, at, .05); musicBus.gain.setTargetAtTime(.3, at + source.buffer.duration, .2); }
  }
  function hush() { if (!speaker) return; try { speaker.stop(); } catch {} speaker = null; musicBus.gain.cancelScheduledValues(0); musicBus.gain.value = on.music ? .3 : 0; }
  let context = null, master, musicBus, effectBus, noise, timer = 0, step = 0, nextTime = 0, tune = 'title', heat = 0, lastBeat = 0;
  const on = { music: true, effects: true };
  // Songs the player can pick in Settings. "synth" is the built-in music. The songs stream from music/, so they do not fill memory.
  const songs = { synth: '', one: 'music/music-1.mp3', two: 'music/music-2.mp3' };
  let pick = 'synth'; try { const saved = localStorage.getItem('yab-music'); if (saved in songs) pick = saved; } catch {}
  const player = new Audio(); player.loop = true; player.preload = 'auto';
  let trackSource = null;
  function startTrack() {
    if (!context || !trackSource) return;
    if (!on.music || pick === 'synth') { player.pause(); return; }
    if (player.dataset.song !== pick) { player.src = songs[pick]; player.dataset.song = pick; }
    player.play().catch(() => {});
  }
  function stopTrack() { player.pause(); }
  const midi = note => 440 * 2 ** ((note - 69) / 12);

  // Each tune: tempo, bass and lead patterns by scale degree over a chord loop.
  const tunes = {
    // Our own marching tune for the fights. leads: eight bars of melody. snare: the drum roll under it.
    march: { bpm: 150, root: 50, scale: [0, 2, 3, 5, 7, 8, 10], chords: [0, 0, -4, -2, 0, 0, -4, -5], bass: 'x..xx.x.x..xx.x.', wave: 'square', kick: 'x...x...x...x.x.', snare: '..x.x.xx..x.xxxx',
      leads: ['0.0.0.2.4...2.0.', '4.4.5.4.2...1.2.', '5.5.7.5.4.2.0.2.', '1...3.1.6.4.3.1.', '7..7.4..2.4.7...', '7.6.4.2.4...4.5.', '5.4.2.0.2.4.5.7.', '4...4.6.8.6.4.1.'] },
    // Our own battle tunes. fat: two voices and an echo, like a 16-bit console. stab: short chords. tom: a low drum.
    funk: { bpm: 130, root: 45, fat: true, scale: [0, 2, 3, 5, 7, 8, 10], chords: [0, 0, -4, -2, 0, 3, -4, -5], bass: 'x..x..x.x..x.xx.', wave: 'square', kick: 'x...x...x...x...', snare: '...x..x....x..x.', tom: '......x..x....x.', stab: '..x..x....x..x..',
      leads: ['4.4..4.2.4..5.4.', '2.2..2.0.2..4...', '5.5..5.4.5..7.5.', '6.5.4.2.1...1.2.', '7..7..4..7..8.7.', '9.8.7.5.7...5...', '5..4..2..5..4.2.', '1.2.4.6.8.6.4...'] },
    storm: { bpm: 144, root: 47, fat: true, scale: [0, 2, 3, 5, 7, 8, 11], chords: [0, 0, 5, 0, -4, -2, 5, 7], bass: 'x.xxx.xxx.xxx.xx', wave: 'sawtooth', kick: 'x..x..x.x..x..x.', snare: '....x..x....x.xx', stab: 'x.......x.......',
      leads: ['7.4.7.8.9.8.7.4.', '2...4.2.0.......', '3.5.7.5.8.7.5.3.', '4...6...7.......', '9.8.7.9.8.7.5.4.', '5.6.8.6.5.......', '3.4.5.7.8.7.8.9.', '8...6...4.6.8...'] },
    gate: { bpm: 162, root: 40, fat: true, scale: [0, 1, 3, 5, 7, 8, 10], chords: [0, 0, 1, 0, 3, 1, -2, 1], bass: 'xxx.xxx.xxx.xxxx', wave: 'sawtooth', kick: 'x.x...x.x.x...x.', snare: '....x.......x..x', tom: '.......x.......x', stab: 'x..x..x.........',
      leads: ['0.0.7.0.0.8.0.7.', '4.5.4.1.0.......', '1.1.8.1.1.9.1.8.', '7...4...5.4.1...', '7.7.9.7.8.7.5.4.', '8.8.9.8.7.5.4.1.', '6.4.6.7.9.7.6.4.', '1.4.5.8.9...8...'] },
    // Our own new tunes, written from scratch. duel: a fast boss fight. chase: a bouncy run. No recordings from anyone else.
    duel: { bpm: 170, root: 43, fat: true, scale: [0, 2, 3, 5, 7, 8, 10], chords: [0, -2, 3, 1, 0, -4, -2, -5], bass: 'x.xx.xx.x.xx.x.x', wave: 'sawtooth', kick: 'x.x.x.x.x.x.x.x.', snare: '....x.......x...',
      leads: ['5.5.7.8.9.8.7.5.', '4.4.6.7.8.7.6.4.', '3.3.5.6.7.6.5.3.', '2...4.5.7.9...9.', '5.5.7.8.9.8.7.5.', '4.4.6.7.8.7.6.4.', '2.3.4.5.6.7.8.9.', '8...9...7...5...'] },
    chase: { bpm: 140, root: 52, scale: [0, 2, 4, 5, 7, 9, 11], chords: [0, 0, -3, -5, 0, 0, -3, -5], bass: 'x.x.x.x.x.x.x.x.', wave: 'square', kick: 'x...x...x...x...', snare: '..x...x...x...x.',
      leads: ['0.0.2.0.4.0.2.0.', '4.4.5.4.2.4.5.4.', '5.5.7.5.4.5.7.5.', '2.2.4.2.0.2.4.2.', '0.0.2.0.4.0.2.0.', '4.4.5.4.2.4.5.7.', '5.5.4.5.7.5.4.2.', '0...2...4...0...'] },
    // Walking-around tune for the 3D world: calm, so it does not wear out. Written in code.
    explore: { bpm: 118, root: 48, scale: [0, 2, 4, 5, 7, 9, 11], chords: [0, -3, -5, -2], bass: 'x.x.x.x.x.x.x.x.', wave: 'triangle', kick: 'x...x...x...x...', snare: '....x.......x...',
      leads: ['0...2...4...2...', '4...5...7...5...', '2...4...5...4...', '7...5...4...2...', '0...2...4...5...', '4...5...7...9...', '5...4...2...0...', '7...9...7...5...'] },
    // Sagittarius: the bass gallops like a horse.
    stars: { bpm: 156, root: 45, fat: true, scale: [0, 2, 3, 5, 7, 9, 10], chords: [0, 0, 3, -2, 0, 5, -2, 4], bass: 'x.xxx.xxx.xxx.xx', wave: 'square', kick: 'x...x...x...x...', snare: '..xx..xx..xx.xxx', tom: '......x.......x.', stab: 'x.....x...x.....',
      leads: ['0...4...7...6.4.', '5.4.2.4.........', '3...5...9...8.7.', '6.5.6.8.........', '7.7.9.7.4.7.9.9.', '9...8...7...5...', '8.6.5.6.8.6.5.3.', '4...6...8...9...'] },
    title: { bpm: 104, root: 45, scale: [0, 3, 5, 7, 10], chords: [0, -4, 3, -2], bass: 'x..x..x.x..x..x.', lead: '0.2.4.3.2.4.5.4.', wave: 'square', kick: 'x...x...x...x...' },
    dojo: { bpm: 96, root: 50, scale: [0, 2, 3, 7, 8], chords: [0, 0, -4, -5], bass: 'x.....x.x...x...', lead: '4...3.2.0...2...', wave: 'triangle', kick: 'x.....x.....x...' },
    neon: { bpm: 126, root: 45, scale: [0, 3, 5, 7, 10], chords: [0, 3, -4, -2], bass: '.xx..xx..xx..xx.', lead: '0.3.5.3.0.4.6.4.', wave: 'sawtooth', kick: 'x...x...x...x...' },
    clock: { bpm: 112, root: 43, scale: [0, 2, 3, 5, 7, 8, 11], chords: [0, 5, -5, 0], bass: 'x...x...x...x...', lead: '0.2.4.2.5.4.2.1.', wave: 'square', kick: 'x.......x.......' },
    void: { bpm: 138, root: 40, scale: [0, 1, 4, 5, 7, 8, 10], chords: [0, 1, 0, -2], bass: 'x.xxx.xxx.xxx.xx', lead: '0.1.4.1.5.4.1.0.', wave: 'sawtooth', kick: 'x..x..x.x..x..x.' }
  };

  function unlock() {
    if (context) { if (context.state === 'suspended') context.resume(); return; }
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    try { context = new Context(); } catch { return; }
    master = context.createDynamicsCompressor();
    master.connect(context.destination);
    [musicBus, effectBus] = [on.music ? .3 : 0, on.effects ? .8 : 0].map(level => { const bus = context.createGain(); bus.gain.value = level; bus.connect(master); return bus; });
    try { trackSource = context.createMediaElementSource(player); trackSource.connect(musicBus); } catch {}
    startTrack();
    noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    nextTime = context.currentTime + .1;
    timer = setInterval(schedule, 60);
  }

  function tone(bus, at, from, to, length, volume, type = 'square', cutoff = 0) {
    const osc = context.createOscillator(), gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + length);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + .004);
    gain.gain.exponentialRampToValueAtTime(.0008, at + length);
    if (cutoff) { const filter = context.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = cutoff; osc.connect(filter).connect(gain); } else osc.connect(gain);
    gain.connect(bus);
    osc.start(at); osc.stop(at + length + .02);
  }
  function hiss(bus, at, length, volume, frequency, type = 'lowpass') {
    const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
    source.buffer = noise; source.loop = true;
    filter.type = type; filter.frequency.setValueAtTime(frequency, at);
    if (type === 'lowpass') filter.frequency.exponentialRampToValueAtTime(Math.max(60, frequency * .15), at + length);
    gain.gain.setValueAtTime(volume, at); gain.gain.exponentialRampToValueAtTime(.0008, at + length);
    source.connect(filter).connect(gain).connect(bus);
    source.start(at, Math.random() * .5); source.stop(at + length + .02);
  }

  function schedule() {
    if (!context || context.state !== 'running') return;
    // After a sleeping tab wakes up, start fresh instead of playing the missed notes at once.
    if (nextTime < context.currentTime - .3) nextTime = context.currentTime + .05;
    const song = tunes[tune], length = 60 / song.bpm / 4;
    while (nextTime < context.currentTime + .16) {
      const at = nextTime, i = step % 16, bar = Math.floor(step / 16), chord = song.chords[bar % song.chords.length], pitch = degree => { const n = song.scale.length; return song.root + chord + song.scale[((degree % n) + n) % n] + 12 * Math.floor(degree / n); };
      if (on.music && pick === 'synth') {
        if (song.bass[i] === 'x') tone(musicBus, at, midi(pitch(0) - 12), midi(pitch(0) - 12), length * 1.7, .5, 'sawtooth', 420 + heat * 500);
        const lead = song.leads ? '.' : song.lead[i];
        if (song.leads) { const line = song.leads[bar % song.leads.length][i], note = Number(line); if (line !== '.') { const high = midi(song.root + 12 + song.scale[note % 7] + 12 * Math.floor(note / 7)); tone(musicBus, at, high, high, length * 1.8, .15, song.wave, 2600); if (bar % 16 > 7) tone(musicBus, at, high / 2, high / 2, length * 1.6, .1, 'sawtooth', 1500); if (song.fat) { tone(musicBus, at, high * 1.007, high * 1.007, length * 1.8, .09, 'square', 3200); tone(musicBus, at + length * 3, high, high, length * 1.2, .05, song.wave, 1400); } } }
        if (song.stab?.[i] === 'x' && (bar % 16 > 3 || heat > .6)) for (const degree of [0, 2, 4]) tone(musicBus, at, midi(pitch(degree) + 12), midi(pitch(degree) + 12), length * .9, .06, 'sawtooth', 2200);
        if (song.tom?.[i] === 'x') tone(musicBus, at, 210, 85, .14, .4, 'sine');
        if (song.snare?.[i] === 'x') hiss(musicBus, at, .07, i % 4 ? .14 : .24, 2300, 'bandpass');
        if (lead !== '.' && (bar % 8 > 1 || heat > .4)) tone(musicBus, at, midi(pitch(Number(lead)) + 12), midi(pitch(Number(lead)) + 12), length * 1.5, .16, song.wave, 2400);
        if (heat > .55 && i % 2 === 0) tone(musicBus, at, midi(pitch(i / 2 + bar) + 24), midi(pitch(i / 2 + bar) + 24), length * .8, .06, 'square');
        if (i === 0) for (const degree of [0, 2, 4]) tone(musicBus, at, midi(pitch(degree)), midi(pitch(degree)), length * 15, .05, 'triangle');
        if (song.kick[i] === 'x') tone(musicBus, at, 130, 38, .16, .75, 'sine');
        if (i % 8 === 4) hiss(musicBus, at, .12, .26, 3200, 'bandpass');
        if (i % 4 === 2 || heat > .5 && i % 2) hiss(musicBus, at, .035, .13, 8000, 'highpass');
      }
      if (song.kick[i] === 'x') lastBeat = at;
      nextTime += length; step++;
    }
  }

  const arpeggio = (notes, gap, length, volume, type = 'square') => notes.forEach((note, i) => tone(effectBus, context.currentTime + i * gap, midi(note), midi(note), length, volume, type));
  const effects = {
    line: (t, take) => speak(t, 'line', take),
    laugh: (t, take) => speak(t, 'laugh', take),
    coin: (t, i = 0) => { const note = 88 + i % 5; tone(effectBus, t, midi(note), midi(note), .05, .1, 'square', 5000); tone(effectBus, t + .05, midi(note + 5), midi(note + 5), .12, .1, 'square', 5000); },
    // Fire, ice, thunder and wind, and the small chime before the boss moves.
    fire: t => { hiss(effectBus, t, .3, .3, 1400); tone(effectBus, t, 190, 70, .22, .18, 'sawtooth', 900); },
    ice: t => { for (const [at, note] of [[0, 96], [.05, 91], [.1, 99]]) tone(effectBus, t + at, midi(note), midi(note), .16, .1, 'triangle'); hiss(effectBus, t, .08, .16, 7000, 'highpass'); },
    thunder: t => { hiss(effectBus, t, .16, .4, 5200, 'bandpass'); tone(effectBus, t, 1400, 90, .14, .16, 'sawtooth'); tone(effectBus, t + .05, 90, 40, .25, .35, 'sine'); },
    wind: t => { hiss(effectBus, t, .34, .3, 1100, 'bandpass'); hiss(effectBus, t + .08, .3, .2, 2200, 'bandpass'); },
    tell: (t, i = 0) => { const note = [79, 86, 74, 67][i] || 79; tone(effectBus, t, midi(note), midi(note), .22, .13, 'triangle'); tone(effectBus, t + .07, midi(note + 7), midi(note + 7), .2, .08, 'sine'); },
    guard: t => { tone(effectBus, t, 150, 80, .12, .5, 'triangle'); hiss(effectBus, t, .05, .3, 1200, 'bandpass'); },
    parry: (t, n = 1) => { tone(effectBus, t, 1250 + n * 180, 1100 + n * 180, .28, .16, 'triangle'); tone(effectBus, t, 2100 + n * 240, 1900 + n * 240, .2, .08); hiss(effectBus, t, .05, .35, 6000, 'highpass'); },
    // Little secrets, all our own.
    quack: t => { for (const at of [0, .17]) { tone(effectBus, t + at, 430, 250, .13, .32, 'sawtooth', 1500); tone(effectBus, t + at, 860, 480, .1, .1, 'square', 1800); } },
    snore: t => { tone(effectBus, t, 62, 105, .8, .3, 'sawtooth', 420); hiss(effectBus, t, .8, .12, 700, 'bandpass'); tone(effectBus, t + 1, 900, 620, .5, .08, 'sine'); },
    kazoo: t => [67, 67, 67, 72, 71, 72, 76].forEach((note, i) => tone(effectBus, t + [0, .1, .2, .3, .48, .58, .68][i], midi(note), midi(note) * 1.02, i === 6 ? .4 : .12, .16, 'sawtooth', 1900)),
    click: t => tone(effectBus, t, 520, 760, .05, .12),
    select: t => tone(effectBus, t, 440, 660, .07, .14, 'triangle'),
    nope: t => tone(effectBus, t, 180, 110, .14, .16),
    land: (t, kind) => { tone(effectBus, t, { p: 210, n: 160, b: 190, r: 120, q: 140, k: 110 }[kind] || 180, 60, .1, .5, 'sine'); hiss(effectBus, t, .05, .22, 1800); },
    windup: t => { tone(effectBus, t, 160, 620, .15, .13, 'sawtooth', 1500); },
    roll: t => { hiss(effectBus, t, .16, .4, 1500, 'bandpass'); tone(effectBus, t, 150, 70, .14, .3, 'sine'); },
    swing: (t, heavy) => hiss(effectBus, t, heavy ? .13 : .07, heavy ? .3 : .2, heavy ? 1300 : 2300, 'bandpass'),
    hop: t => { tone(effectBus, t, 210, 430, .1, .28, 'sine'); hiss(effectBus, t, .04, .16, 2600); },
    smash: (t, power = 1) => {
      tone(effectBus, t, 190, 32, .3 + power * .16, .95, 'sine'); hiss(effectBus, t, .16 + power * .22, .7, 5200);
      for (let i = 0; i < 7; i++) tone(effectBus, t + .03 + i * .035 * Math.random() * 2, 900 + Math.random() * 1800, 300, .05, .07, 'square');
    },
    castle: t => { tone(effectBus, t, 130, 50, .22, .7, 'sine'); hiss(effectBus, t, .12, .4, 1500); },
    rise: () => arpeggio([57, 60, 64, 69, 72, 76, 81], .045, .14, .13),
    check: t => { for (const i of [0, 1, 2]) tone(effectBus, t + i * .09, 880, 830, .07, .18); },
    combo: (t, level = 1) => arpeggio([0, 4, 7].map(n => 62 + n + Math.min(12, level * 2)), .05, .12, .14),
    power: () => arpeggio([52, 59, 64, 71, 76], .04, .25, .13, 'sawtooth'),
    rewind: t => { for (let i = 0; i < 8; i++) tone(effectBus, t + i * .04, 900 - i * 90, 500 - i * 40, .05, .12, 'sawtooth', 2500); },
    tension: t => { tone(effectBus, t, 70, 520, 1.3, .22, 'sawtooth', 900); for (let i = 0; i < 10; i++) hiss(effectBus, t + 1.3 * (i / 10) ** .6, .04, .2, 2600); },
    versus: t => { tone(effectBus, t, 90, 30, .7, .9, 'sine'); hiss(effectBus, t, .6, .5, 6000); arpeggio([45, 52, 57], .1, .5, .14, 'sawtooth'); },
    // Our own victory call: a drum roll, then brass in two voices.
    win: t => {
      for (let i = 0; i < 8; i++) hiss(effectBus, t + i * .045, .05, .1 + i * .025, 2300, 'bandpass');
      [[.38, 67, .14], [.54, 67, .1], [.65, 71, .14], [.82, 74, .3], [1.14, 72, .14], [1.3, 76, .14], [1.46, 79, .85]].forEach(([at, note, long]) => { for (const [down, loud] of [[0, .2], [5, .1], [12, .12]]) tone(effectBus, t + at, midi(note - down), midi(note - down), long + .08, loud, 'sawtooth', 2600); });
      for (const at of [.38, .82, 1.46]) { tone(effectBus, t + at, 120, 40, .25, .5, 'sine'); hiss(effectBus, t + at, .3, .2, 5000, 'highpass'); }
    },
    lose: () => arpeggio([60, 58, 55, 51, 48], .17, .4, .15, 'triangle'),
    unlock: () => arpeggio([72, 79, 84, 88], .07, .35, .13),
    tick: t => tone(effectBus, t, 1300, 1100, .025, .1),
    cheer: (t, power = 1) => { hiss(effectBus, t, .5 + power * .4, .1 + power * .07, 1300, 'bandpass'); hiss(effectBus, t + .06, .5 + power * .3, .06 + power * .05, 2600, 'bandpass'); },
    jab: (t, n = 1) => { tone(effectBus, t, 240 + n * 30, 70, .09, .6, 'sine'); hiss(effectBus, t, .06, .5, 3800); tone(effectBus, t + .01, 420 + n * 90, 520 + n * 110, .07, .1); },
    // Every piece has its own voice. what: 0 a hit, 1 a combo, 2 the final move.
    voice: (t, [piece, what = 0]) => {
      const say = (at, from, to, length, type, volume = .12, cut = 0) => tone(effectBus, t + at, from, to, length, volume, type, cut);
      ({
        // Pawn: a squeaky yip.
        p: () => { if (!what) say(0, 760, 1050, .05, 'square', .06); else for (let i = 0; i < what * 3; i++) say(i * .07, 700 + i * 90, 1100 + i * 110, .06, 'square', .09); },
        // Knight: hooves, then a whinny.
        n: () => { for (let i = 0; i < 1 + what * 2; i++) { say(i * .06, 320 - i % 2 * 70, 90, .05, 'sine', .4); hiss(effectBus, t + i * .06, .02, .16, 2600); } for (let i = 0; i < what * 6; i++) say(.1 + i * .045, 1150 - i * 60 + i % 2 * 130, 1000 - i * 60, .05, 'sawtooth', .06, 2600); },
        // Bishop: a bell.
        b: () => { for (const [ratio, volume] of [[1, .12], [2.01, .07], [2.76, .05]]) say(0, 523 * ratio * (what ? 1 : 1.5), 520 * ratio * (what ? 1 : 1.5), what ? .5 + what * .3 : .12, 'sine', volume * (what ? 1.3 : .6)); if (what > 1) say(.18, 784, 780, .8, 'sine', .12); },
        // Rook: stone grinding, and a thud.
        r: () => { say(0, 120, 34, .12 + what * .14, 'sine', .55); hiss(effectBus, t, .08 + what * .16, .3, 520); if (what) for (let i = 0; i < 5; i++) hiss(effectBus, t + .06 + i * .04, .03, .2, 900); },
        // Queen: glass and a whip crack.
        q: () => { hiss(effectBus, t, .03, .32, 7000, 'highpass'); for (let i = 0; i < what * 4; i++) say(.02 + i * .045, midi(76 + [0, 4, 7, 11, 12, 16, 19, 23][i]), midi(76 + [0, 4, 7, 11, 12, 16, 19, 23][i]), .16, 'triangle', .1); },
        // King: a small brass band clears its throat.
        k: () => { if (!what) say(0, 196, 185, .07, 'sawtooth', .1, 900); else [[0, 55], [.12, 59], [.24, 62], [.4, 67]].slice(0, what * 2).forEach(([at, note]) => { say(at, midi(note), midi(note), .16, 'sawtooth', .13, 1500); say(at, midi(note - 12), midi(note - 12), .16, 'square', .05, 900); }); }
      })[piece]?.();
    },
    boo: t => { for (let i = 0; i < 5; i++) tone(effectBus, t + i * .03, 150 + i * 11, 92 + i * 7, .75, .05, 'sawtooth', 520); },
    // One silly noise for each taunt.
    taunt: (t, i = 0) => {
      const slide = (at, from, to, length, type = 'square', volume = .16) => tone(effectBus, t + at, from, to, length, volume, type, 2600);
      [() => { for (let k = 0; k < 5; k++) slide(k * .11, 620 - k * 40, 430 - k * 30, .09); }, () => slide(0, 210, 70, .9, 'sawtooth'), () => { for (let k = 0; k < 3; k++) { slide(k * .26, 500, 820, .12); slide(k * .26 + .12, 820, 460, .13); } },
        () => { slide(0, 240, 180, .16, 'sawtooth', .22); slide(.2, 300, 200, .22, 'sawtooth', .22); }, () => { for (const at of [0, .13, .34, .47]) slide(at, 380, 760, .07); slide(.6, 420, 980, .2); }, () => { for (let k = 0; k < 4; k++) slide(k * .2, k % 2 ? 300 : 400, k % 2 ? 290 : 390, .05); },
        () => { for (let k = 0; k < 9; k++) slide(k * .045, 170 + k % 2 * 60, 120, .045, 'sawtooth', .2); }, () => arpeggio([67, 71, 74, 79], .07, .16, .13)][i]?.();
    },
    blip: (t, pitch = 1) => tone(effectBus, t, 240 * pitch, 260 * pitch, .035, .07)
  };

  return {
    unlock,
    play(name, detail) { if (context && context.state === 'running' && on.effects) effects[name]?.(context.currentTime, detail); },
    setTune(name) { if (tune === name) return; tune = name; step = 0; if (context) nextTime = Math.max(nextTime, context.currentTime + .05); },
    setHeat(value) { heat = Math.max(0, Math.min(1, value)); },
    // 1 on the beat, falling to 0, so scenery can pulse along.
    pulse() { return context && on.music && context.state === 'running' ? Math.max(0, 1 - Math.max(0, context.currentTime - lastBeat) * 3.2) : 0; },
    hush,
    set(which, value) { on[which] = value; hush(); if (context) (which === 'music' ? musicBus : effectBus).gain.value = value ? (which === 'music' ? .3 : .8) : 0; if (which === 'music') startTrack(); },
    setSong(name) { if (!(name in songs)) return; pick = name; try { localStorage.setItem('yab-music', name); } catch {} startTrack(); },
    get song() { return pick; },
    rest(quiet) { if (context) quiet ? context.suspend() : context.resume(); }
  };
})();
document.addEventListener('visibilitychange', () => Sound.rest(document.hidden));
