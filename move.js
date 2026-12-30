// How the hero runs, jumps and rolls. Only numbers here: no drawing and no page access, so Node can test it.
// quest.js calls step() 90 times a second and adds the pictures, sounds and fighting.
const Move = (() => {
  // Speeds and distances are in stage pixels. The stage is 320 wide.
  const sliders = {
    run: { name: 'Run speed', low: 80, high: 170, normal: 120 },
    jump: { name: 'Jump height', low: 40, high: 80, normal: 58 },
    fall: { name: 'Fall speed', low: 80, high: 220, normal: 135 },
    roll: { name: 'Roll distance', low: 50, high: 150, normal: 96 }
  };
  const RISE = .3;    // seconds from the ground to the top of a full jump
  const ROLL = .34;   // how long a roll lasts
  const SAFE = .28;   // how much of it nothing can hit
  const REST = .12;   // wait before the next roll
  const LATE = .1;    // a jump still counts this long after walking off an edge
  const LIP = 7;      // a landing that is this many pixels short still counts
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const toward = (value, goal, by) => value < goal ? Math.min(goal, value + by) : Math.max(goal, value - by);
  const glide = k => 1 - (1 - clamp(k, 0, 1)) ** 1.7;

  // Saved numbers come from the browser, so anything odd falls back to the normal value.
  const load = saved => Object.fromEntries(Object.entries(sliders).map(([id, { low, high, normal }]) => [id, Number.isFinite(saved?.[id]) ? clamp(saved[id], low, high) : normal]));
  const lift = tune => 2 * tune.jump / RISE;
  // The highest deck at or below the feet. Falling feet get a little help at the edge.
  const under = (me, decks) => { const near = me.vy < 0 ? 9 : 5, reach = me.vy < 0 ? LIP : 2; return Math.max(0, ...decks.filter(([x, wide, up]) => Math.abs(me.x - x - wide / 2) < wide / 2 + near && me.up >= up - reach).map(deck => deck[2])); };

  // want: { dir, hold, jump, roll }. Returns what happened, for sounds and pictures.
  function step(me, want, dt, { tune, decks = [], low, high, speed = 1, pace = 1, double = false, spin = false, loose = false }) {
    const seen = [], run = tune.run * speed;
    let grounded = me.vy <= 0 && me.up <= under(me, decks);
    if (grounded) { me.air = 0; me.jumps = 0; me.spun = false; }
    const fresh = grounded || me.air < LATE && !me.jumps;
    me.rollRest = (me.rollRest || 0) - dt;

    // One barrel roll per jump, once it is learned.
    if (want.roll && (fresh || spin && !me.spun) && me.act !== 'roll' && me.rollRest <= 0) {
      if (want.dir) me.face = want.dir;
      Object.assign(me, { act: 'roll', t: 0, dodged: false }); me.inv = Math.max(me.inv, SAFE); seen.push('roll');
      if (!fresh) { me.spun = true; me.vy = clamp(me.vy, 0, 60); seen.push('spin'); }
    }
    // A roll can turn into a long jump once it is half done.
    if (want.jump && (me.act !== 'roll' || me.t > ROLL / 2) && (fresh || double && me.jumps < 2)) {
      if (me.act === 'roll') me.vx = me.face * run * 1.35;
      me.vy = lift(tune) * (fresh ? 1 : .86); me.jumps = fresh ? 1 : 2; me.act = ''; me.air = Math.max(me.air, LATE); grounded = false;
      seen.push(fresh ? 'jump' : 'double');
    }

    if (me.act === 'roll') {
      me.x += me.face * tune.roll * (glide(me.t / ROLL) - glide((me.t - dt) / ROLL));
      me.vx = me.face * run;
      if (me.t >= ROLL) { me.act = ''; me.rollRest = REST; if (want.dir !== me.face) me.vx *= .4; seen.push('up'); }
    } else {
      if (!loose) {
        const turning = want.dir && me.vx * want.dir < 0;
        if (turning && grounded && !me.skid && Math.abs(me.vx) > run * .7) { me.skid = .12; seen.push('skid'); }
        // Seconds to reach full speed, turn round or stop. The air is a little looser than the ground.
        const time = grounded ? turning ? .07 : want.dir ? .09 : .08 : want.dir ? .13 : .3;
        me.vx = toward(me.vx, want.dir * run * pace, run / time * dt);
      }
      me.x += me.vx * dt;
    }
    me.skid = Math.max(0, (me.skid || 0) - dt);
    if (me.x < low || me.x > high) { me.x = clamp(me.x, low, high); me.vx = 0; }

    // Rising slows gently while the button is held and quickly when it is let go. Falling is always faster.
    let pull = 2 * tune.jump / RISE ** 2;
    if (me.vy > 0) pull *= want.hold || !me.jumps ? 1 : 5; else pull *= tune.fall / 100;
    if (want.hold && me.jumps && Math.abs(me.vy) < 45) pull *= .6;
    if (me.act === 'roll' && me.spun) pull = 2 * tune.jump / RISE ** 2 * .25;
    me.vy = Math.max(-520, me.vy - pull * dt);
    const floor = under(me, decks);
    me.up += me.vy * dt;
    if (me.vy <= 0 && me.up <= floor) {
      if (me.air > .12) { me.land = Math.min(1, me.air); seen.push('land'); }
      Object.assign(me, { up: floor, vy: 0, air: 0, jumps: 0 }); grounded = true;
    } else { me.air += dt; grounded = false; }
    return { seen, grounded };
  }
  // Is there ground at this height when the hero slides to x? Keeps a lunge from sliding off a deck.
  const solid = (x, up, decks) => under({ x, up, vy: 0 }, decks) >= up - 1;
  return { sliders, load, lift, step, solid, ROLL, SAFE, LATE };
})();
if (typeof module !== 'undefined') module.exports = Move;
