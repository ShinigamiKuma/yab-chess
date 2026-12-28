// All sound is synthesized here: arcade effects and a small step sequencer with a tune per arena.
// Browsers only allow sound after the first tap or key press, so unlock() runs from those.
const Sound = (() => {
  let context = null, master, musicBus, effectBus, noise, timer = 0, step = 0, nextTime = 0, tune = 'title', heat = 0, lastBeat = 0;
  const on = { music: true, effects: true };
  const midi = note => 440 * 2 ** ((note - 69) / 12);

  // Each tune: tempo, bass and lead patterns by scale degree over a chord loop.
  const tunes = {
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
      const at = nextTime, i = step % 16, bar = Math.floor(step / 16), chord = song.chords[bar % 4], pitch = degree => { const n = song.scale.length; return song.root + chord + song.scale[((degree % n) + n) % n] + 12 * Math.floor(degree / n); };
      if (on.music) {
        if (song.bass[i] === 'x') tone(musicBus, at, midi(pitch(0) - 12), midi(pitch(0) - 12), length * 1.7, .5, 'sawtooth', 420 + heat * 500);
        const lead = song.lead[i];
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
    click: t => tone(effectBus, t, 520, 760, .05, .12),
    select: t => tone(effectBus, t, 440, 660, .07, .14, 'triangle'),
    nope: t => tone(effectBus, t, 180, 110, .14, .16),
    land: (t, kind) => { tone(effectBus, t, { p: 210, n: 160, b: 190, r: 120, q: 140, k: 110 }[kind] || 180, 60, .1, .5, 'sine'); hiss(effectBus, t, .05, .22, 1800); },
    windup: t => { tone(effectBus, t, 160, 620, .15, .13, 'sawtooth', 1500); },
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
    win: () => arpeggio([60, 64, 67, 72, 67, 72, 76, 79, 84], .1, .3, .16),
    lose: () => arpeggio([60, 58, 55, 51, 48], .17, .4, .15, 'triangle'),
    unlock: () => arpeggio([72, 79, 84, 88], .07, .35, .13),
    tick: t => tone(effectBus, t, 1300, 1100, .025, .1),
    cheer: (t, power = 1) => { hiss(effectBus, t, .5 + power * .4, .1 + power * .07, 1300, 'bandpass'); hiss(effectBus, t + .06, .5 + power * .3, .06 + power * .05, 2600, 'bandpass'); },
    jab: (t, n = 1) => { tone(effectBus, t, 240 + n * 30, 70, .09, .6, 'sine'); hiss(effectBus, t, .06, .5, 3800); tone(effectBus, t + .01, 420 + n * 90, 520 + n * 110, .07, .1); },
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
    set(which, value) { on[which] = value; if (context) (which === 'music' ? musicBus : effectBus).gain.value = value ? (which === 'music' ? .3 : .8) : 0; },
    rest(quiet) { if (context) quiet ? context.suspend() : context.resume(); }
  };
})();
document.addEventListener('visibilitychange', () => Sound.rest(document.hidden));
