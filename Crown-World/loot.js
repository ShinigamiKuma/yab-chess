// Crown Quest's numbers: items, stats, loot odds and the stages of World 1. No drawing and no page access,
// so Node can test all of it. This copy belongs to Crown World: it adds a second hand and what gear asks of you.
const Loot = (() => {
  const tiers = { common: { name: 'Common', grade: 'D', color: '#b9c0cc', worth: 60 }, uncommon: { name: 'Uncommon', grade: 'C', color: '#6fdc8c', worth: 160 }, rare: { name: 'Rare', grade: 'B', color: '#6fb8ff', worth: 280 }, epic: { name: 'Epic', grade: 'A', color: '#c58bff', worth: 420 }, relic: { name: 'Crown Relic', grade: 'S', color: '#ffd34d', worth: 1500 }, royal: { name: 'Royal', grade: 'SS', color: '#ff7a5a', worth: 4000 }, perfect: { name: 'Perfect', grade: 'PERFECT', color: '#ffffff', worth: 10000 } };
  const slots = { weapon: 'Weapon', second: 'Second hand', armor: 'Armor', boots: 'Boots', amulet: 'Amulet', card: 'Skill cards' };
  // o outline, w white, s silver, g gold, b brown, k wood, r red, c cyan, u blue, v green, p purple
  const items = {
    splinter: { name: 'Splinter Sword', slot: 'weapon', tier: 'common', stats: { attack: 6 }, blade: ['#5b3a22', '#9c6b3f', '#d9a86a'], about: 'Was a chair leg this morning.', art: '.........oo.|........okko|.......okko.|......okko..|.....okko...|.oo.okko....|.obokko.....|..obbo......|.obobbo.....|obo..oo.....|oo..........' },
    fork: { name: 'Royal Fork', slot: 'weapon', tier: 'uncommon', needs: { might: 8 }, stats: { attack: 12, crit: 5 }, blade: ['#8a5a1c', '#ffce5a', '#fff3c0'], about: 'Attacks two things at once. Also good for pasta.', art: '..os.os.os..|..os.os.os..|..os.os.os..|..osssssss..|...ogggggo..|....ogggo...|.....ogo....|.....ogo....|.....ogo....|.....oro....|.....oro....' },
    checkblade: { name: 'Checkmate Blade', slot: 'weapon', tier: 'epic', needs: { might: 12, hand: 8 }, stats: { attack: 20, crit: 12 }, blade: ['#3a2ba0', '#7de8ff', '#ffffff'], about: 'Ends arguments.', art: '..........oo|.........ocw|........ocwo|.......ocwo.|......ocwo..|.oo..ocwo...|.ogoocwo....|..ogcwo.....|..oggo......|.opogo......|opo.oo......|oo..........' },
    stubborn: { name: 'Stubborn & Sorry', slot: 'weapon', tier: 'perfect', legend: 'stubborn', stats: { attack: 22, crit: 10 }, blade: ['#5a1010', '#ff3b3b', '#ffd0d0'], about: 'Two swords. Fills both hands. Its hidden third sword is Last Red Thing.' },
    moonfang: { name: 'Moonfang', slot: 'second', tier: 'relic', from: 'archer', needs: { hand: 12 }, stats: { attack: 14, crit: 8 }, power: 'twin', about: 'A second sword. Few hands are quick enough to hold two.', art: '..........oo|.........oco|........occo|.......occo.|......occo..|.oo..occo...|.opoocco....|..opco......|..oppo......|.oboppo.....|obo.oo......|oo..........' },
    padding: { name: 'Pawn Padding', slot: 'armor', tier: 'common', stats: { defense: 14 }, about: 'Two pillows and a lot of hope.', art: '.oo......oo.|obbo....obbo|obkbooooobko|obkkbbbbkkbo|.obkkbbkkbo.|..obkkkkbo..|..obbkkbbo..|..obkkkkbo..|..obbkkbbo..|..obkkkkbo..|...oooooo...' },
    plate: { name: 'Rook Plate', slot: 'armor', tier: 'uncommon', needs: { might: 10 }, stats: { defense: 30, health: 20 }, about: 'Built like a castle. Because it was one.', art: 'oo.oo..oo.oo|osoosoosooso|osssswwsssso|osuuswwsuuso|.osssswssso.|..osswwsso..|..osuuuuso..|..osswwsso..|..osssssso..|..osuuuuso..|...oooooo...' },
    cloak: { name: 'Gale Cloak', slot: 'armor', tier: 'epic', stats: { defense: 24, speed: 6 }, element: 'wind', about: 'The wind pushes back whoever hits you.', art: '....oooo....|...ocwwco...|..occcccco..|..ocuccuco..|.occuccucco.|.ocucccccuo.|occuccccucco|ocucccccccuo|ocucccccccuo|ouooccccoouo|oo..oooo..oo' },
    sandals: { name: 'Dojo Sandals', slot: 'boots', tier: 'common', stats: { speed: 7, defense: 4 }, about: 'They squeak. Enemies hear you coming.', art: '............|............|............|.oooo..oooo.|okkrkookrkko|okrkroorkrko|okkrkookrkko|okkkkookkkko|obkkkookkkbo|.obbbo.obbbo|..ooo...ooo.' },
    gallop: { name: 'Gallop Boots', slot: 'boots', tier: 'epic', stats: { speed: 15 }, power: 'jump', about: 'Jump again in midair.', art: '............|..oooo......|.opppo..oo..|.opppo.owwo.|.opppoowwo..|.opppowwo...|.oppppoo....|.oppppppoo..|.opppppppgo.|.oggggggggo.|..ooooooooo.' },
    bean: { name: 'Lucky Bean', slot: 'amulet', tier: 'common', stats: { luck: 15 }, about: 'Nobody knows what it grows into.', art: '...oggo.....|..og..go....|..og...go...|...og..go...|....oggo....|....ovvoo...|...ovvvvo...|..ovwvvvvo..|..ovvvvvvo..|...ovvvvo...|....oooo....' },
    crown: { name: 'Comeback Crown', slot: 'amulet', tier: 'relic', stats: { health: 40, luck: 30 }, power: 'revive', about: 'Get back up once in every stage.', art: '.....oo.....|o...oggo...o|go..oggo..og|ggo.oggo.ogg|oggoggggoggo|oggggggggggo|ogrggccggrgo|oggggggggggo|.owggggggwo.|.oggggggggo.|..oooooooo..' },
    archer: { name: "Archer's Star", slot: 'amulet', tier: 'epic', from: 'archer', stats: { attack: 8, crit: 8 }, power: 'star', about: 'Every combo also shoots a star. Only Sagittarius has it.', art: '.....oo.....|....oggo....|....oggo....|ooooogwooooo|oggggwwggggo|.oggwwwwggo.|..oggwwggo..|..ogggggpo..|.ogggooggpo.|.oggo..oggo.|.ooo....ooo.' },
    forkcard: { name: 'Thunder Fork', slot: 'card', tier: 'common', skill: 'fork', element: 'thunder', about: 'Every third hit jumps to someone else.', art: '.oooooooooo.|.owwwwwwwwo.|.owrwwwwrwo.|.owrrwwrrwo.|.owwrwwrwwo.|.owwrrrrwwo.|.owwwrrwwwo.|.owwwrrwwwo.|.owwwrrwwwo.|.owwwwwwwwo.|.oooooooooo.' },
    charge: { name: 'Gale Charge', slot: 'card', tier: 'uncommon', skill: 'charge', element: 'wind', about: 'You run faster, and every third hit blows them away.', art: '.oooooooooo.|.owwwwwwwwo.|.owwwuwwwwo.|.ouwwuuwwwo.|.owwwuuuwwo.|.ouuuuuuuwo.|.owwwuuuwwo.|.ouwwuuwwwo.|.owwwuwwwwo.|.owwwwwwwwo.|.oooooooooo.' },
    ember: { name: 'Ember Heart', slot: 'card', tier: 'uncommon', element: 'fire', about: 'Every third hit sets them on fire.', art: '.oooooooooo.|.owwwwwwwwo.|.owwwwrwwwo.|.owwwrrwwwo.|.owwrrrrwwo.|.owrrggrrwo.|.owrggggrwo.|.owrrggrrwo.|.owwrrrrwwo.|.owwwwwwwwo.|.oooooooooo.' },
    wall: { name: 'Frost Wall', slot: 'card', tier: 'epic', skill: 'wall', element: 'ice', about: 'Every third hit chills. Chill them twice and they freeze.', art: '.oooooooooo.|.owwwwwwwwo.|.owpwppwpwo.|.owppppppwo.|.owwppppwwo.|.owwppppwwo.|.owwpoopwwo.|.owwpoopwwo.|.owppppppwo.|.owwwwwwwwo.|.oooooooooo.' }
  };
  // New gear, drawn with the shapes above in other colors.
  const paint = (id, map) => items[id].art.replace(/[a-z]/g, c => map[c] || c);
  Object.assign(items, {
    saber: { name: "Bishop's Saber", slot: 'weapon', tier: 'rare', needs: { might: 10 }, stats: { attack: 16, crit: 8 }, blade: ['#24408a', '#c3ccd8', '#ffffff'], about: 'Only cuts on the diagonal.', art: paint('checkblade', { c: 's', p: 'u' }) },
    gatebreaker: { name: 'Gatebreaker', slot: 'weapon', tier: 'relic', from: 'bull', needs: { might: 18 }, stats: { attack: 27, crit: 6, health: 20 }, blade: ['#7a2b22', '#e8352c', '#ffce5a'], about: 'Taurus never knocks.', art: paint('checkblade', { c: 'r', w: 'g', p: 'b' }) },
    verdict: { name: 'The Last Word', slot: 'weapon', tier: 'royal', from: 'ultimate', level: 20, needs: { might: 16, hand: 12 }, stats: { attack: 36, crit: 16 }, only: true, blade: ['#b3261e', '#ffc83c', '#ffffff'], about: 'For the one who taunts a star sign and gets away with it.', art: paint('checkblade', { c: 'g', w: 'w', p: 'r', g: 'r' }) },
    towers: { name: 'Tower Boots', slot: 'boots', tier: 'rare', stats: { speed: 9, health: 18 }, about: 'Heavy, but they know where they are going.', art: paint('gallop', { p: 's', w: 'u' }) },
    bullring: { name: 'Bull Ring', slot: 'amulet', tier: 'epic', from: 'bull', stats: { health: 45, attack: 9 }, about: 'It was in his nose. Wash it first.', art: paint('bean', { v: 'g', w: 'w' }) }
  });
  const skills = {
    leap: { name: 'L-Leap', wait: 5 }, fork: { name: 'Fork Strike', wait: 4 }, charge: { name: 'Cavalry Charge', wait: 6 }, wall: { name: 'Castle Wall', wait: 13 }
  };
  const best = 5;

  const fresh = () => ({ level: 1, xp: 0, own: {}, worn: { weapon: '', second: '', armor: '', boots: '', amulet: '', card1: '', card2: '' }, stars: {}, dry: 0, bosses: 0, at: 0 });
  // Saves come from the browser, so anything odd falls back to a clean value.
  function load(saved) {
    const clean = fresh(), whole = (value, low, high) => Number.isInteger(value) && value >= low && value <= high;
    if (!saved || typeof saved !== 'object') return clean;
    if (whole(saved.level, 1, 50)) clean.level = saved.level;
    if (Number.isFinite(saved.xp) && saved.xp >= 0) clean.xp = Math.min(saved.xp, need(clean.level) - 1);
    for (const id in items) if (whole(saved.own?.[id], 1, best)) clean.own[id] = saved.own[id];
    for (const place in clean.worn) { const id = saved.worn?.[place]; if (clean.own[id] && items[id].slot === place.replace(/\d/, '')) clean.worn[place] = id; }
    if (clean.worn.card1 === clean.worn.card2) clean.worn.card2 = '';
    for (const stage of stages) if (whole(saved.stars?.[stage.id], 1, 3)) clean.stars[stage.id] = saved.stars[stage.id];
    for (const key of ['dry', 'bosses']) if (whole(saved[key], 0, 1e6)) clean[key] = saved[key];
    if (whole(saved.at, 0, stages.length - 1)) clean.at = saved.at;
    return clean;
  }

  // --- Growing ---
  // The top level for now. A hero that was already higher keeps its level.
  const cap = 25;
  const need = level => Math.round(50 * level ** 1.5);
  function learn(hero, xp) {
    let ups = 0;
    hero.xp += xp;
    while (hero.xp >= need(hero.level) && hero.level < cap) { hero.xp -= need(hero.level); hero.level++; ups++; }
    if (hero.level >= cap) hero.xp = Math.min(hero.xp, need(hero.level) - 1);
    return ups;
  }
  // Every extra copy of an item makes it 10% stronger. One without numbers has nothing to improve.
  const top = id => items[id].stats && !items[id].only ? best : 1;
  const boosted = (id, level) => Object.fromEntries(Object.entries(items[id].stats || {}).map(([stat, value]) => [stat, Math.round(value * (1 + (level - 1) * .1))]));
  function stats(hero) {
    const total = { health: 100 + 12 * (hero.level - 1), attack: 10 + 2 * (hero.level - 1), defense: 5 + 2 * (hero.level - 1), speed: 100, crit: 5, luck: 0 };
    for (const id of Object.values(hero.worn)) if (id) for (const [stat, value] of Object.entries(boosted(id, hero.own[id]))) total[stat] += value;
    return total;
  }
  // The elements that the worn gear adds, and the one the armor answers with.
  const elements = hero => ['card1', 'card2', 'armor'].map(place => items[hero.worn[place]]?.element).filter(Boolean);
  const armor = hero => items[hero.worn.armor]?.element || '';
  const powers = hero => Object.values(hero.worn).map(id => items[id]?.power).filter(Boolean);
  const hit = (attack, defense, power = 1) => Math.max(1, attack * power * 100 / (100 + defense));

  // --- Loot ---
  // A boss: 50% common, 26% uncommon, 12% rare, 10% epic and 2% relic. Royal and Perfect never drop by chance. Luck multiplies the relic chance.
  function odds(luck = 0) { const relic = Math.min(.5, .02 * (1 + luck / 100)), rest = (1 - relic) / .98; return { common: .5 * rest, uncommon: .26 * rest, rare: .12 * rest, epic: .1 * rest, relic }; }
  const easy = { common: .7, uncommon: .18, rare: .08, epic: .04, relic: 0 };
  const promise = 40;
  function pick(table, random) { let n = random(); for (const tier in table) { n -= table[tier]; if (n < 0) return tier; } return 'common'; }
  // Returns an item id, or '' when a repeated stage drops nothing.
  function roll(hero, boss, random = Math.random) {
    if (!boss && random() >= .5) return '';
    let tier = boss && hero.dry >= promise - 1 ? 'relic' : pick(boss ? odds(stats(hero).luck) : easy, random);
    if (boss && !hero.bosses && tier === 'common') tier = 'uncommon';
    if (boss) { hero.bosses++; hero.dry = tier === 'relic' ? 0 : hero.dry + 1; }
    const pool = common(tier);
    return pool[Math.floor(random() * pool.length)];
  }
  // What anyone can drop or sell. A star sign's own prize comes only from that boss.
  function common(tier) { return Object.keys(items).filter(id => items[id].tier === tier && !items[id].from); }
  // Gear that lies in a stage. Never a Crown Relic.
  function find(random = Math.random) { const tier = pick(easy, random), pool = common(tier); return pool[Math.floor(random() * pool.length)]; }
  // Adds an item. A new one goes straight into an empty slot.
  function take(hero, id) {
    const had = hero.own[id] || 0;
    if (had >= top(id)) return { id, level: had, spare: true };
    hero.own[id] = had + 1;
    const places = items[id].slot === 'card' ? ['card1', 'card2'] : [items[id].slot], free = !had && places.find(place => !hero.worn[place]);
    if (free) hero.worn[free] = id;
    return { id, level: had + 1, fresh: !had, worn: Boolean(free) };
  }
  function wear(hero, id) {
    const { slot } = items[id];
    if (!hero.own[id]) return;
    const on = Object.keys(hero.worn).find(place => hero.worn[place] === id);
    if (on) hero.worn[on] = '';
    if (items[id].legend) hero.worn.second = '';
    if (slot === 'second' && items[hero.worn.weapon]?.legend) hero.worn.weapon = '';
    else if (slot !== 'card') hero.worn[slot] = id;
    else if (!hero.worn.card1) hero.worn.card1 = id;
    else if (!hero.worn.card2) hero.worn.card2 = id;
    else { hero.worn.card1 = hero.worn.card2; hero.worn.card2 = id; }
  }

  // --- World 1 ---
  // p walks and punches, g has a gun, b dives, n is an elite knight. The ones with a `boss` name are bosses: R the Gatekeeper, S Sagittarius.
  const foes = {
    p: { letter: 'p', health: .5, attack: 12, defense: 0, speed: 46, xp: 8, wide: 10 }, g: { letter: 'p', health: .45, attack: 12, defense: 0, speed: 40, xp: 10, wide: 10 },
    b: { letter: 'b', health: .8, attack: 16, defense: 5, speed: 52, xp: 14, wide: 11 }, n: { letter: 'n', health: 3, attack: 18, defense: 10, speed: 62, xp: 30, wide: 13 },
    d: { letter: 'p', health: 2.5, attack: 0, defense: 0, speed: 60, xp: 0, wide: 10 },
    R: { letter: 'r', boss: 'GATEKEEPER', health: 12, attack: 15, defense: 15, speed: 50, xp: 90, wide: 24 },
    S: { letter: 'n', boss: 'SAGITTARIUS', health: 11, attack: 14, defense: 12, speed: 58, xp: 110, wide: 30 }
  };
  const foe = (kind, level) => ({ ...foes[kind], health: Math.round(60 * 1.15 ** (level - 1) * foes[kind].health), attack: foes[kind].attack * 1.1 ** (level - 1) });
  const stages = [
    { id: 'alley', kind: 'fight', tune: 'march', press: [1.6, 1.7, 1.6], name: 'Back Alley', about: 'Pawns block the way to the dojo. Show them your combos.', level: 1, length: 760, par: 45, xp: 25, first: 'splinter', at: [40, 158], waves: [[150, 'pp'], [360, 'ppp'], [590, 'pgp']], crates: [[270, 0], [505, 36]], decks: [[480, 70, 36]] },
    { id: 'bridge', kind: 'fight', tune: 'funk', press: [1.8, 2, 2], name: 'Lantern Bridge', about: 'Pop guns ahead. Hit or parry a bullet to send it back.', level: 2, length: 900, par: 60, xp: 35, first: 'forkcard', at: [102, 124], waves: [[150, 'gpp'], [370, 'bp'], [560, 'gbg'], [740, 'ppbp']], crates: [[280, 36], [660, 0]], decks: [[250, 80, 36], [620, 70, 40]] },
    { id: 'chest', kind: 'chest', name: 'Puzzle Chest', about: 'A chess lock. Give checkmate in 2 to open it.', at: [160, 164], first: 'charge', xp: 30 },
    { id: 'yard', kind: 'fight', tune: 'storm', press: [1.8, 2.2, 2.2], name: 'Dojo Courtyard', about: 'Bishops dive from above. The black knight waits at the end.', level: 3, length: 960, par: 75, xp: 45, first: 'padding', at: [212, 118], waves: [[150, 'bpp'], [360, 'gbp'], [570, 'bgb'], [790, 'npp']], crates: [[270, 0], [480, 36], [700, 0]], decks: [[450, 80, 36]] },
    { id: 'gate', kind: 'boss', tune: 'gate', press: [1.2, 1.1, 1.1], name: 'The Gatekeeper', about: 'A rook the size of a door. You never know what comes next, but it glows first. Watch where.', level: 4, length: 320, par: 70, xp: 60, at: [276, 78], waves: [[0, 'R']], crates: [], decks: [] },
    // The star sign bosses. `sky` keeps them off the road, `prize` is an item that only they drop. See zodiac.js.
    { id: 'archer', kind: 'boss', sky: true, tune: 'stars', press: [1.3, 1.6, 1.3], name: 'Sagittarius', about: 'Half knight, half horse, and he never misses. Send his arrows back.', hint: 'Watch where it glows. Bow: arrows, so block them or hit them back. Over his head: move out of the rings. Hooves: jump over him, twice. Tail: get away from behind him. Two arrows sent back make him dizzy.', level: 5, length: 320, par: 80, xp: 80, first: 'archer', prize: 'archer', at: [196, 54], waves: [[0, 'S']], crates: [], decks: [] }
  ];
  const chest = { belt: 'red', count: 2, goal: 'Open the chest: mate in 2', fen: 'r6k/6pp/7N/8/2Q5/8/5PPP/6K1 w - - 0 1' };
  const open = (hero, index) => index === 0 || Boolean(hero.stars[stages[index - 1].id]);
  return { tiers, slots, items, skills, stages, chest, best, promise, fresh, load, cap, need, learn, stats, boosted, powers, elements, armor, hit, odds, roll, find, common, top, take, wear, foe, open };
})();
if (typeof module !== 'undefined') module.exports = Loot;
