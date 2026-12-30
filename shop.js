// The Pawn Shop's numbers: prices, today's shelf, supplies, colors and bounties. No drawing, so Node can test it.
// Everything costs play coins. Coins are earned by playing and never sold for real money, and nothing here is a surprise box:
// the player always sees exactly what they buy.
const Shop = ((Loot) => {
  const { items } = Loot;
  const prices = {
    gear: { common: 120, uncommon: 300, epic: 800 },              // Crown Relics are not for sale. Only the boss drops them.
    upgrade: { common: 50, uncommon: 100, epic: 220, relic: 400 }, // Times the level it has now.
    spare: { common: 30, uncommon: 75, epic: 200, relic: 500 },    // What an extra copy of a finished item sells for.
    shelf: 25, sale: .75
  };
  // What a stage pays besides the coins that rivals drop.
  const pay = { star: 15, clean: index => 10 + index * 5, combo: hits => Math.min(20, Math.floor(hits / 5) * 5), foe: { p: 1, g: 2, b: 3, n: 10, R: 40, S: 50, d: 0 } };
  const most = 5;
  const supplies = {
    tea: { name: 'Hot Tea', price: 40, about: 'Drinks itself when you are nearly out of health. Heals 40%.', art: '............|...w..w.....|..w..w......|...w..w.....|.ooooooooo..|.orrrrrrroo.|.owwwwwwwo.o|.owwwwwwwo.o|.owwwwwwwoo.|..owwwwwo...|...ooooo....|.sssssssss..' },
    jar: { name: 'Element Jar', price: 35, about: 'Start the fight with fire, ice, thunder or wind on 12 attacks.', art: '...oooooo...|...okkkko...|...oooooo...|..occcccco..|.occgggccco.|.ocgggcccco.|.occcggccco.|.occggcccco.|.occgccccco.|.occcccccco.|..occcccco..|...oooooo...' },
    wrap: { name: 'Bubble Wrap', price: 45, about: 'The first three hits just go pop.', art: 'oooooooooooo|ocwcocwcocco|occcocccocco|occcocccocco|oooooooooooo|ocwcocwcocco|occcocccocco|occcocccocco|oooooooooooo|ocwcocwcocco|occcocccocco|oooooooooooo' }
  };
  // A color changes the clothes of every fighter and the light of their hits. Looks only.
  const coats = {
    mint: { name: 'Mint', price: 250, cloth: '#2fae86', light: ['#8dffd6', '#1f7f66'] }, ocean: { name: 'Ocean', price: 250, cloth: '#2f63c8', light: ['#8cc8ff', '#2447a8'] }, cherry: { name: 'Cherry', price: 250, cloth: '#e0407a', light: ['#ff9cc4', '#b3245e'] },
    ghost: { name: 'Ghost', price: 700, cloth: '#c9d4ea', light: ['#ffffff', '#8fa4cc'] }, shadow: { name: 'Shadow', price: 700, cloth: '#3a2f4a', light: ['#c79bff', '#3a1f66'] }, gold: { name: 'Solid Gold', price: 1500, cloth: '#e6a91f', light: ['#fff0a8', '#c97a10'] }
  };
  // needs: the stage that must be open before this one can come up.
  const jobs = {
    pawn: { text: 'Knock out 25 pawns', goal: 25, coins: 40 }, combo: { text: 'Land 20 combos', goal: 20, coins: 35 }, parry: { text: 'Parry 6 attacks', goal: 6, coins: 45 }, clear: { text: 'Clear 4 stages', goal: 4, coins: 40 },
    clean: { text: 'Clear a stage without getting hurt', goal: 1, coins: 50 }, chess: { text: 'Win a chess match', goal: 1, coins: 50 }, mix: { text: 'Mix two elements 4 times', goal: 4, coins: 45 }, freeze: { text: 'Freeze 4 rivals', goal: 4, coins: 45 },
    bishop: { text: 'Knock out 8 bishops', goal: 8, coins: 45, needs: 1 }, final: { text: 'Do 3 final moves', goal: 3, coins: 50, needs: 4 }, knight: { text: 'Knock out 2 black knights', goal: 2, coins: 55, needs: 3 }, boss: { text: 'Beat the Gatekeeper', goal: 1, coins: 60, needs: 4 }, archer: { text: 'Beat Sagittarius', goal: 1, coins: 75, needs: 5 }
  };
  const bonus = 50;

  const own = (object, key) => typeof key === 'string' && Object.hasOwn(object, key);
  const fresh = () => ({ day: '', roll: 0, sold: [], bag: { tea: 0, jar: 0, wrap: 0 }, pack: { tea: true, jar: true, wrap: true }, jobs: [], coat: '', coats: [] });
  // Saves come from the browser, so anything odd falls back to a clean value.
  function load(saved) {
    const clean = fresh(), whole = (value, high) => Number.isInteger(value) && value >= 0 && value <= high, list = value => Array.isArray(value) ? value : [];
    if (!saved || typeof saved !== 'object') return clean;
    if (/^\d{4}-\d\d-\d\d$/.test(saved.day)) clean.day = saved.day;
    if (whole(saved.roll, 999)) clean.roll = saved.roll;
    clean.sold = [...new Set(list(saved.sold).filter(id => own(items, id)))];
    for (const id in supplies) { if (whole(saved.bag?.[id], most)) clean.bag[id] = saved.bag[id]; clean.pack[id] = saved.pack?.[id] !== false; }
    for (const job of list(saved.jobs)) if (own(jobs, job?.id) && whole(job.n, jobs[job.id].goal) && clean.jobs.length < 3 && !clean.jobs.some(other => other.id === job.id)) clean.jobs.push({ id: job.id, n: job.n });
    clean.coats = [...new Set(list(saved.coats).filter(id => own(coats, id)))];
    if (clean.coats.includes(saved.coat)) clean.coat = saved.coat;
    return clean;
  }
  // The same words always give the same row of numbers.
  function dice(words) {
    let n = 2166136261; for (const letter of words) n = Math.imul(n ^ letter.charCodeAt(0), 16777619);
    return () => { n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const dayOf = date => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  // A new day brings a new shelf and new bounties. A clock that is turned back changes nothing.
  function refresh(shop, hero, date = new Date()) {
    const day = dayOf(date); if (day <= shop.day) return shop;
    const random = dice(day + 'jobs'), open = Object.keys(jobs).filter(id => !jobs[id].needs || Loot.open(hero, jobs[id].needs));
    Object.assign(shop, { day, roll: 0, sold: [], jobs: [] });
    while (shop.jobs.length < 3) shop.jobs.push({ id: open.splice(Math.floor(random() * open.length), 1)[0], n: 0 });
    return shop;
  }
  // Four things: two common, one uncommon and one epic. One of them is cheaper today.
  function shelf(shop) {
    const random = dice(shop.day + 'shelf' + shop.roll), pool = Loot.common, take = list => list.splice(Math.floor(random() * list.length), 1)[0], common = pool('common');
    const ids = [take(common), take(common), take(pool('uncommon')), take(pool('epic'))], sale = Math.floor(random() * 4);
    return ids.map((id, i) => ({ id, sale: i === sale, price: Math.round(prices.gear[items[id].tier] * (i === sale ? prices.sale : 1)) }));
  }
  const again = shop => prices.shelf * 2 ** Math.min(4, shop.roll);
  const upgrade = (hero, id) => (hero.own[id] || 0) && hero.own[id] < Loot.top(id) ? prices.upgrade[items[id].tier] * hero.own[id] : 0;
  const spare = id => prices.spare[items[id].tier];
  // Something happened. Gives back the bounties that this finished, with what each one pays.
  function count(shop, what, n = 1) {
    const done = [], job = shop.jobs.find(job => job.id === what);
    if (!job || job.n >= jobs[what].goal) return done;
    job.n = Math.min(jobs[what].goal, job.n + n);
    if (job.n === jobs[what].goal) { done.push({ text: jobs[what].text, coins: jobs[what].coins }); if (shop.jobs.every(job => job.n >= jobs[job.id].goal)) done.push({ text: 'All three bounties', coins: bonus }); }
    return done;
  }
  return { prices, pay, most, supplies, coats, jobs, bonus, fresh, load, refresh, shelf, again, upgrade, spare, count, dayOf };
})(typeof module !== 'undefined' ? require('./loot.js') : Loot);
if (typeof module !== 'undefined') module.exports = Shop;
