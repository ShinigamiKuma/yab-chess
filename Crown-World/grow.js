// How the hero grows: levels, combos, gear, the skill tree, saving, and the hero screen that shows them.
// Items and level numbers come from loot.js, the same book the movement room uses.
const Grow = (() => {
  const $ = id => document.getElementById(id), KEY = new URLSearchParams(location.search).has('legend') ? 'yab-crown-legends-test' : 'yab-crown-world', fingers = matchMedia('(pointer: coarse)').matches, signs = fingers ? { U: '↑', D: '↓', L: '←', R: '→', J: 'SWORD', K: 'LIFT' } : { U: 'W', D: 'S', L: 'A', R: 'D', J: '←', K: '↑' };
  // --- The combo book. Directions, then J (sword) or K (lift). `also` is a second way to enter it.
  // `grade`: the sword it needs, 0 is D and 4 is S. `wait`: seconds before it can be used again. `warm`: seconds of fighting before the first use. ---
  const legendTest = new URLSearchParams(location.search).has('legend');
  const arts = [
    { id: 'rush', name: 'Royal Rush', keys: 'RRJ', also: 'LLJ', level: 1, grade: 0, wait: 4, about: 'Flash through everyone in the way.' },
    { id: 'leap', name: 'L-Leap', keys: 'DUK', level: 1, grade: 0, wait: 4, about: 'Up, over, and down on their heads.' },
    { id: 'cross', name: 'Crossfire', keys: 'LRJ', also: 'RLJ', level: 3, grade: 0, wait: 5, about: 'Two slashes fly out as an X.' },
    { id: 'fan', name: 'Crown Fan', keys: 'DDJ', level: 5, grade: 1, wait: 7, about: 'Five spinning crowns that come back.' },
    { id: 'charge', name: 'Cavalry Charge', keys: 'DRK', also: 'DLK', level: 7, grade: 1, wait: 9, about: 'Three golden knights ride them down.' },
    { id: 'whirl', name: 'Royal Whirlwind', keys: 'LRLJ', also: 'RLRJ', level: 9, grade: 2, wait: 8, about: 'Spin and drag everyone along.' },
    { id: 'beam', name: 'Candle Beam', keys: 'DUJ', level: 11, grade: 2, wait: 9, about: 'One bolt of light through the whole line.' },
    { id: 'drop', name: 'Castle Drop', keys: 'UDK', level: 13, grade: 3, wait: 10, about: 'A tower lands on the crowd.' },
    { id: 'zigzag', name: 'Zigzag', keys: 'UDUJ', level: 15, grade: 3, wait: 12, about: 'Strike eight times faster than they can turn.' },
    { id: 'decree', name: 'Long Live Me', keys: 'UUDDK', level: 17, grade: 3, wait: 20, warm: 15, about: 'A golden blast that also heals you.' },
    { id: 'storm', name: "Queen's Storm", keys: 'LLRUDJ', level: 20, grade: 4, wait: 22, warm: 20, about: 'The world goes dark. Then every cut lands at once.' },
    { id: 'mate', name: 'Judgment Day', keys: 'UDLRK', level: 23, grade: 4, wait: 30, warm: 30, about: 'All the pieces fall from the sky.' }
    ,{ id: 'twin', name: 'Moonfang Waltz', keys: 'LRLRJ', also: 'RLRLJ', level: 8, grade: 0, wait: 14, gear: 'twin', about: 'Sixteen cuts with two swords. Only with Moonfang in your other hand.' }
    ,{ id: 'steak', name: 'Steak Knight', keys: 'DDRRJ', also: 'DDLLJ', level: 1, grade: 0, wait: 20, gear: 'stubborn', special: true, about: 'Two crossing cuts, a launching kick, a backflip and a red cut that pins and splits. Once per fight.' }
    ,{ id: 'fangs', name: 'Twin Crescents', keys: 'LRK', also: 'RLK', level: 1, grade: 0, wait: 6, gear: 'twin', about: 'Both swords throw a moon. Only with Moonfang in your other hand.' }
  ];
  // --- What you can raise yourself: two points for every level. Everyone starts at 5. ---
  const traits = {
    might: { name: 'Strength', color: '#ff6a3c', about: '+3% damage and +4 health. Heavy weapons and armor ask for it.' },
    quick: { name: 'Speed', color: '#5fe0c4', about: '+1% running and rolling, and moves flow sooner.' },
    mind: { name: 'Intelligence', color: '#a08bff', about: 'Tornado, earthquake, thunder and the King hit 5% harder and return sooner.' },
    hand: { name: 'Dexterity', color: '#ffc44a', about: '+1% critical hits, 1% harder combos and more time to parry. Fine weapons ask for it.' }
  }, START = 5, MOST = 40;
  // The three powers are taken from the world, not given.
  const gifts = [['Tornado', 'Get past the tornado at the bridge'], ['Earthquake', 'Beat the Gatekeeper in the crystal hollow'], ['Thunder', 'Make Sagittarius angry and survive his lightning']];
  // --- The tree: four branches, learned from the bottom up. One point for every level. ---
  const branches = {
    wind: { name: 'WIND', about: 'Faster and smoother', color: '#5fe0c4', nodes: [['feet', 'Quick Feet', 'Run 15% faster.'], ['roll', 'Long Roll', 'Rolls go further and keep you safe longer.'], ['flow', 'Smooth Hands', 'Every move flows into the next one sooner.'], ['cut', 'Cutting Dash', 'Rolling through rivals cuts them.'], ['twin', 'Afterimage', 'A perfect dodge leaves a copy of you that explodes.']] },
    rock: { name: 'ROCK', about: 'Block and stand firm', color: '#ffb23c', nodes: [['guard', 'Steady Guard', 'Blocked hits do no damage at all.'], ['wide', 'Calm Parry', 'You get almost twice as long to parry.'], ['wall', 'Castle Wall', 'You can block the big hits that break a guard.'], ['echo', 'Echo', 'A parry blasts everyone around you.'], ['iron', 'Iron Crown', '30% more health, and small hits no longer stop your combos.']] },
    eye: { name: 'EYE', about: 'Feel attacks coming', color: '#a08bff', nodes: [['sense', 'Sixth Sense', 'Lines flash around your head and point at danger.'], ['slow', 'Slow World', 'Just before a hit lands, time slows. You stay quick. Every 9 seconds.'], ['read', 'Read Minds', "Shows a boss's next attack, even his tricks."], ['long', 'Deep Breath', 'Slow World lasts longer and returns twice as fast.'], ['weak', 'Weak Point', 'Every hit in Slow World is a critical hit.']] },
    fire: { name: 'FIRE', about: 'Hit harder', color: '#ff6a3c', nodes: [['edge', 'Sharp Edge', 'All damage up by 12%.'], ['link', 'Linked Combos', 'Different combos in a row grow twice as fast.'], ['cool', 'Hot Hands', 'Tornado, earthquake and thunder return 30% sooner.'], ['crown', 'Hungry Crown', 'The golden bar fills 60% faster.'], ['boom', 'Big Finish', 'Beaten rivals explode and hurt the others.']] }
  };
  const nodes = Object.values(branches).flatMap(b => b.nodes.map(n => n[0]));
  let slot = 1, name = '', at = 0, trait = {}, power = [0, 0, 0], sure = 0, note = '', timer = 0, hero = Loot.fresh(), tree = {}, coins = 0, rank = 0, top = 0, tab = 'stats', pick = 'feet', seen = {}, wins = {};

  const keyOf = n => KEY + (n > 1 ? '-' + n : ''), read = (n = slot) => { try { const v = JSON.parse(localStorage.getItem(keyOf(n)) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
  const cleanName = v => typeof v === 'string' ? v.replace(/[^\p{L}\p{N} .!'-]/gu, '').trim().slice(0, 14) : '';
  const whole = (v, low, high, or) => Number.isInteger(v) && v >= low && v <= high ? v : or;
  // Inside the chess game, that game keeps the name, coins and save. This side sends the hero, and how many coins came or went.
  const host = parent !== window; let joined = false, turn = 0, sentCoins = 0;
  const tell = message => parent.postMessage({ yab: 'world', turn, ...message }, '*');
  if (host) addEventListener('message', ({ source, data }) => {
    if (source !== parent || data?.yab !== 'chess') return;
    if (data.do === 'load') { turn = data.turn; fill({ ...data.world, name: data.name, coins: data.coins }); name = String(data.name || ''); sentCoins = coins; joined = true; for (const k of ['music', 'effects']) { const on = data.settings?.[k] !== false; Sound.set(k, on); document.querySelector(`[data-do=${k === 'music' ? 'music' : 'sounds'}]`)?.setAttribute('aria-pressed', on); } changed(); }
    else if (data.do === 'kept' && data.turn === turn) mark(data.ok === true);
  });
  function leave() { save(); tell({ do: 'leave' }); }
  // Asks the chess side to open its save dialog. The world is sent first, so the file holds what is on screen.
  function file() { save(); tell({ do: 'file' }); }
  function load() { if (host) { fill({}); tell({ do: 'hello', old: oldHero() }); return; } try { slot = whole(+localStorage.getItem(KEY + '-slot'), 1, 3, 1); } catch {} fill(read()); }
  function fill(s) { name = cleanName(s.name); at = Number.isFinite(s.at) ? s.at : 0; hero = Loot.load(s.hero); if (legendTest) hero.own.stubborn = 1; trait = {}; for (const k in traits) trait[k] = Math.min(whole(s.trait?.[k], 0, MOST - START, 0), free()); power = [0, 1, 2].map(i => s.power?.[i] === 1 || s.won === true ? 1 : 0); coins = whole(s.coins, 0, 1e9, host ? 0 : 1000); top = whole(s.top, 0, 20, s.won === true ? 1 : 0); rank = whole(s.rank, 0, top, top); tree = {}; for (const b of Object.values(branches)) for (const [id] of b.nodes) { if (s.tree?.[id] !== 1 || points() < 1) break; tree[id] = 1; } seen = {}; for (const a of arts) if (s.seen?.[a.id]) seen[a.id] = 1; wins = {}; for (const k of ['archer', 'aries', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'capricorn', 'aquarius', 'pisces', 'bull', 'ultimate', 'secret', 'red']) if (s.wins?.[k] === 1) wins[k] = 1; if (top > 0) wins.archer = 1; fits(); }
  const pack = () => ({ name, at, hero, trait, power, tree, coins, rank, top, seen, wins });
  let worked = true; function save() { clearTimeout(timer); timer = 0; at = Date.now(); if (host) { if (!joined) return; const { name: _, coins: now, ...world } = pack(); tell({ do: 'save', world, gain: now - sentCoins }); sentCoins = now; return; } try { localStorage.setItem(keyOf(slot), JSON.stringify(pack())); worked = true; } catch { worked = false; } mark(worked); }
  function mark(ok) { worked = ok; const n = $('saved'); if (n) { n.textContent = worked ? 'Saved' : 'Could not save'; n.classList.remove('on'); void n.offsetWidth; n.classList.add('on'); } }
  const soon = () => { if (!timer) timer = setTimeout(save, host ? 200 : 900); };
  const spent = () => Object.values(trait).reduce((a, v) => a + v, 0), free = () => (hero.level - 1) * 2 - spent(), level = k => START + (trait[k] || 0), more = k => trait[k] || 0;
  // Gear can ask for strength or dexterity.
  const lacks = id => (hero.level < (Loot.items[id].level || 0) ? ['Level ' + Loot.items[id].level] : []).concat(Object.entries(Loot.items[id].needs || {}).filter(([k, v]) => level(k) < v).map(([k, v]) => `${traits[k].name} ${v}`)).join(' and ');
  function fits() { for (const p in hero.worn) if (hero.worn[p] && lacks(hero.worn[p])) hero.worn[p] = ''; }
  function take(id) { const got = Loot.take(hero, id); fits(); got.worn = Object.values(hero.worn).includes(id); return got; }
  function earn(i) { if (power[i]) return false; power[i] = 1; save(); return true; }
  const two = () => Loot.powers(hero).includes('twin');
  const has = id => tree[id] === 1, points = () => hero.level - 1 - Object.keys(tree).length;
  // The better of the two swords counts, so Moonfang opens the S combos too.
  const grades = Object.keys(Loot.tiers), gradeOf = id => id ? grades.indexOf(Loot.items[id].tier) : 0, held = () => Math.max(gradeOf(hero.worn.weapon), two() ? gradeOf(hero.worn.second) : 0), needs = a => `${Loot.tiers[grades[a.grade]].grade} sword`;
  const legend = id => Loot.items[hero.worn.weapon]?.legend === id;
  const known = () => { const g = held(), both = two(); return arts.filter(a => a.level <= hero.level && a.grade <= g && (!a.gear || (a.gear === 'twin' ? both : legend(a.gear)))); };
  // The longest known combo that the last presses end with.
  function match(presses, ready) { let found = null; for (const a of known()) if (!ready || ready(a)) for (const k of [a.keys, a.also]) if (k && presses.endsWith(k) && (!found || k.length > found.long)) found = { art: a, long: k.length }; return found?.art || null; }
  const show = keys => [...keys].map(k => signs[k] || k).join(' ');

  // --- What it all adds up to ---
  const stats = () => Loot.stats(hero);
  const sum = {
    power: () => (1 + (stats().attack - 10) / 40) * (1 + more('might') * .03) * (has('edge') ? 1.12 : 1),
    health: () => Math.round((stats().health + 40 + more('might') * 4) * (has('iron') ? 1.3 : 1)),
    armor: () => 100 / (100 + (stats().defense - 5) * .8),
    speed: () => 1 + (stats().speed - 100) / 160 + (has('feet') ? .15 : 0) + more('quick') * .01,
    crit: () => .05 + stats().crit / 100 + more('hand') * .01, flow: () => (has('flow') ? .68 : 1) * (1 - Math.min(.2, more('quick') * .008)), wait: () => (has('cool') ? .7 : 1) * (1 - Math.min(.35, more('mind') * .012)), magic: () => 1 + more('mind') * .05, art: () => 1 + more('hand') * .01, parry: () => (has('wide') ? .38 : .22) + more('hand') * .003, fury: () => has('crown') ? 1.6 : 1
  };
  const fightsUp = () => ({ health: 1 + rank * .45, hurt: 1 + rank * .18, xp: 1 + rank * .4 });
  function gain(xp) { const before = hero.level, ups = Loot.learn(hero, Math.round(xp * fightsUp().xp)); save(); return { ups, news: arts.filter(a => !a.gear && a.level > before && a.level <= hero.level) }; }
  function wonBoss() { top = Math.min(20, Math.max(top, rank + 1)); rank = top; save(); }

  // --- The hero screen ---
  const ink = { o: '#1c0f22', w: '#ffffff', s: '#c3ccd8', g: '#ffc83c', b: '#6a3f22', k: '#b98048', r: '#e8352c', c: '#7de8ff', u: '#3a62d8', v: '#5fc24a', p: '#a24fe8' };
  function icon(id, size = 48) { const rows = Loot.items[id].art.split('|'), c = document.createElement('canvas'); c.width = 12; c.height = 12; c.style.width = c.style.height = size + 'px'; const p = c.getContext('2d'); rows.forEach((r, y) => [...r].forEach((m, x) => { if (ink[m]) { p.fillStyle = ink[m]; p.fillRect(x, y, 1, 1); } })); return c; }
  const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const words = { attack: 'attack', defense: 'defense', speed: 'speed', crit: 'critical hits', luck: 'luck', health: 'health' };
  const powers = { jump: 'A third jump', revive: 'Get up once after a fall', star: 'Every combo shoots a star', twin: 'Opens the two-sword combos' };
  const describe = id => { const i = Loot.items[id], lv = hero.own[id] || 1; return [...Object.entries(Loot.boosted(id, lv)).map(([k, v]) => `+${v} ${words[k]}`), i.power ? powers[i.power] : '', i.element ? `Every third hit: ${i.element}` : ''].filter(Boolean).join(', '); };
  const price = id => 40 * hero.own[id] * { common: 1, uncommon: 1.5, rare: 2, epic: 2.5, relic: 4, royal: 6, perfect: 8 }[Loot.items[id].tier];
  const tierOf = id => Loot.tiers[Loot.items[id].tier], cost = id => tierOf(id).worth, badge = id => { const n = make('i', 'grade', tierOf(id).grade); n.title = tierOf(id).name; return n; };
  // Selling gives 40% back, one copy at a time. The last copy goes back to the shop's shelf.
  const worth = id => Math.round(tierOf(id).worth * .4); let selling = '';
  function sell(id) { if (!hero.own[id]) return 0; const n = worth(id); if (--hero.own[id] < 1) { delete hero.own[id]; for (const p in hero.worn) if (hero.worn[p] === id) hero.worn[p] = ''; } fits(); coins += n; save(); return n; }
  // The friend at the camp sells everything up to rare, and one epic that changes with your rank.
  const stock = () => { const e = Loot.common('epic'); return [...Loot.common('common'), ...Loot.common('uncommon'), ...Loot.common('rare'), e[(top + hero.bosses) % e.length]]; };
  function buy(id) { if (coins < cost(id) || (hero.own[id] || 0) >= Loot.top(id)) return false; coins -= cost(id); take(id); save(); return true; }
  function raise(k) { if (free() < 1 || level(k) >= MOST) return false; trait[k] = more(k) + 1; save(); return true; }
  function choose(n) { save(); slot = n; try { localStorage.setItem(KEY + '-slot', n); } catch {} fill(read()); }
  // A save as text, to carry a hero to another device. Reading one goes through the same checks as a normal save.
  const code = () => btoa(unescape(encodeURIComponent(JSON.stringify(pack())))); function paste(text) { try { const v = JSON.parse(decodeURIComponent(escape(atob(text.trim())))); if (!v || typeof v !== 'object' || !v.hero) return false; fill(v); save(); return true; } catch { return false; } }
  const press = (text, cls, go, off) => { const b = make('button', cls, text); b.disabled = !!off; b.onclick = go; return b; };
  function statsTab(body) {
    const wrap = make('div', 'traits'); for (const [k, t] of Object.entries(traits)) { const row = make('div', 'trait'); row.style.setProperty('--c', t.color); row.style.setProperty('--v', level(k) / MOST); const top_ = make('div'); top_.append(make('b', '', t.name), make('strong', '', level(k) + '')); const bar = make('div', 'gauge'); bar.append(make('i')); row.append(top_, bar, make('p', '', t.about), press('+1', 'btn' + (free() ? ' main' : ''), () => { raise(k); Sound.play('unlock'); render(); }, !free() || level(k) >= MOST)); row.lastChild.setAttribute('aria-label', 'Raise ' + t.name); wrap.append(row); } body.append(wrap);
    const box = make('div', 'about'), text = make('div'); text.append(make('b', '', free() ? `${free()} stat points to spend` : 'No stat points left'), make('p', '', 'Two more with every level.')); box.append(text, press('Take all points back', 'btn', () => { trait = {}; fits(); save(); Sound.play('select'); render(); }, !spent())); body.append(box);
    const facts = make('dl', 'facts'); for (const [a, b] of [['Damage', '×' + sum.power().toFixed(2)], ['Health', sum.health()], ['Damage you take', Math.round(sum.armor() * 100) + '%'], ['Running speed', Math.round(sum.speed() * 100) + '%'], ['Critical hits', Math.round(sum.crit() * 100) + '%'], ['Power of the three skills', '×' + sum.magic().toFixed(2)], ['Time to parry', sum.parry().toFixed(2) + ' s'], ['Rank', rank + 1]]) { const d = make('div'); d.append(make('dt', '', a), make('dd', '', b + '')); facts.append(d); } body.append(facts, make('p', 'hint', hero.level >= Loot.cap ? 'Level 25 is the top, for now. They say a rabbit knows a secret way past it. It is not in the game yet, and it will only come out online.' : 'The top level is 25. They say a rabbit knows a way past it.'));
    const got = make('div', 'gifts'); gifts.forEach(([n, how], i) => { const d = make('div', power[i] ? 'on' : ''); d.append(make('b', '', n), make('span', '', power[i] ? 'Yours' : how)); got.append(d); }); body.append(got);
  }
  function shopTab(body) {
    const list = make('div', 'bag'); for (const id of stock()) { const i = Loot.items[id], own = hero.own[id] || 0, full = own >= Loot.top(id), need = lacks(id), row = make('div', 'gear'); row.style.setProperty('--c', Loot.tiers[i.tier].color); const t = make('div'); t.append(make('b', '', i.name), make('p', '', describe(id)), make('p', 'joke', need ? 'Needs ' + need : i.about)); row.append(badge(id), icon(id), t, press(full ? 'Best' : own ? `Again: ${cost(id)}` : `Buy: ${cost(id)}`, 'btn' + (!full && coins >= cost(id) ? ' main' : ''), () => { if (buy(id)) { Sound.play('unlock'); render(); } }, full || coins < cost(id))); list.append(row); } body.append(make('p', 'hint', `You have ${coins} coins. Buying the same thing again makes it stronger. Rivals, crates and bosses drop coins.`), list);
  }
  function saveTab(body) {
    if (host) { const box = make('div', 'about'), t = make('div'); t.append(make('b', '', name), make('p', '', worked ? 'This is your chess player. The name, the coins and the save are the same in both games, and everything saves by itself.' : 'This browser is not letting the game save.'), make('p', '', 'Change your name, sign in or make a save file in the chess menu.')); box.append(t, press('Back to chess', 'btn main', leave), press(sure ? 'Tap again to erase' : 'Erase this hero', 'btn', () => { if (!sure) { sure = 1; render(); setTimeout(() => { sure = 0; if (tab === 'save' && !$('hero').hidden) render(); }, 4000); return; } sure = 0; wipe(); changed(); render(); })); body.append(box, make('p', 'hint', 'Erasing starts the 3D hero again. Your coins and your chess stay.')); return; }
    const who = make('div', 'about'), label = make('label', '', 'Nickname'), box = make('input'); box.maxLength = 14; box.value = name; box.placeholder = 'Hero ' + slot; box.autocomplete = 'off'; label.append(box); box.onkeydown = e => { if (e.key !== 'Escape') e.stopPropagation(); if (e.key === 'Enter') box.blur(); }; box.onchange = () => { name = cleanName(box.value); save(); render(); }; who.append(label, make('p', '', worked ? `Saves by itself, in this browser on this device.${at ? ' Last time: ' + new Date(at).toLocaleString() : ''}` : 'This browser is not letting the game save.')); body.append(who);
    const list = make('div', 'slots'); for (let n = 1; n <= 3; n++) { const s = n === slot ? pack() : read(n), row = make('div', n === slot ? 'on' : ''), t = make('div'); t.append(make('b', '', cleanName(s.name) || 'Hero ' + n), make('p', '', s.hero ? `Level ${Loot.load(s.hero).level}, rank ${whole(s.rank, 0, 20, 0) + 1}, ${whole(s.coins, 0, 1e7, 0)} coins` : 'Empty')); row.append(t, press(n === slot ? 'Playing' : s.hero ? 'Switch' : 'New hero', 'btn', () => { choose(n); Sound.play('select'); changed(); render(); }, n === slot)); list.append(row); } body.append(list);
    const box2 = make('div', 'about'), area = make('textarea'); area.placeholder = 'Paste a hero code here'; area.spellcheck = false; area.setAttribute('aria-label', 'Hero code'); area.onkeydown = e => { if (e.key !== 'Escape') e.stopPropagation(); }; const t2 = make('div'); t2.append(make('b', '', 'Move this hero to another device'), make('p', '', note || 'Show the code, copy it, and paste it in this same place on the other device.')); box2.append(t2, area, press('Show my code', 'btn', () => { area.value = code(); area.select(); try { navigator.clipboard?.writeText(area.value).catch(() => {}); } catch {} }), press('Use this code', 'btn', () => { note = paste(area.value) ? 'Hero loaded.' : 'That code does not work. Nothing was changed.'; changed(); render(); note = ''; }), press(sure ? 'Tap again to erase' : 'Erase this hero', 'btn', () => { if (!sure) { sure = 1; render(); setTimeout(() => { sure = 0; if (tab === 'save' && !$('hero').hidden && !document.activeElement?.closest('textarea,input')) render(); }, 4000); return; } sure = 0; wipe(); changed(); render(); })); body.append(box2);
  }
  let changed = () => {}; function wipe() { clearTimeout(timer); timer = 0; if (host) { const keep = name; fill({ coins }); name = keep; return save(); } try { localStorage.removeItem(keyOf(slot)); } catch {} fill({}); }
  function render() {
    const body = $('hero-body'); body.replaceChildren(); for (const n of document.querySelectorAll('[data-tab]')) n.setAttribute('aria-selected', n.dataset.tab === tab); $('hero-level').textContent = (name ? name + ', level ' : 'Level ') + hero.level; $('hero-xp').style.setProperty('--v', (hero.xp / Loot.need(hero.level)).toFixed(3)); $('hero-coins').textContent = coins + ' coins'; $('hero-points').textContent = [points() ? points() + ' skill' : '', free() ? free() + ' stat' : ''].filter(Boolean).join(' and ') + (points() || free() ? ' points to spend' : '');
    if (tab === 'stats') statsTab(body); else if (tab === 'shop') shopTab(body); else if (tab === 'save') saveTab(body); else if (tab === 'tree') {
      const wrap = make('div', 'tree'); for (const [key, b] of Object.entries(branches)) { const col = make('div', 'branch'); col.style.setProperty('--c', b.color); [...b.nodes].reverse().forEach(([id, name]) => { const i = b.nodes.findIndex(n => n[0] === id), ready = !has(id) && (i === 0 || has(b.nodes[i - 1][0])), n = make('button', 'node' + (has(id) ? ' has' : ready ? ' ready' : ''), name); if (id === pick) n.classList.add('pick'); n.onclick = () => { if (pick === id && ready && points() > 0) learn(id); else { pick = id; render(); document.querySelector('.node.pick')?.focus(); } }; col.append(n); }); const foot = make('div', 'root'); foot.append(make('b', '', b.name), make('span', '', b.about)); col.append(foot); wrap.append(col); } body.append(wrap);
      const b = Object.values(branches).find(b => b.nodes.some(n => n[0] === pick)), i = b.nodes.findIndex(n => n[0] === pick), [, name, about] = b.nodes[i], ready = !has(pick) && (i === 0 || has(b.nodes[i - 1][0])), box = make('div', 'about'), text = make('div'); text.append(make('b', '', name), make('p', '', about)); const go = make('button', 'btn' + (ready && points() ? ' main' : ''), has(pick) ? 'Learned' : !ready ? `Learn ${b.nodes[i - 1][1]} first` : points() ? 'Learn' : 'Level up for a point'); go.disabled = has(pick) || !ready || !points(); go.onclick = () => learn(pick); const undo = make('button', 'btn', 'Take all points back'); undo.disabled = !Object.keys(tree).length; undo.onclick = () => { tree = {}; save(); Sound.play('select'); render(); }; box.append(text, go, undo); body.append(box);
    } else if (tab === 'combos') {
      const list = make('div', 'book'); for (const a of arts) { const on = known().includes(a), row = make('div', 'art' + (on ? '' : ' shut')); const keys = make('span', 'keys-row'); for (const k of a.keys) keys.append(make('kbd', 'JK'.includes(k) ? 'hit' : '', signs[k] || k)); const t = make('div'); t.append(make('b', '', a.name), make('p', '', a.about)); row.append(keys, t, make('em', '', on ? seen[a.id] ? `${a.wait} s` : 'NEW' : [a.level > hero.level ? `Level ${a.level}` : '', a.gear ? (a.gear === 'twin' ? 'Moonfang' : 'Stubborn & Sorry') : a.grade > held() ? needs(a) : ''].filter(Boolean).join(', '))); list.append(row); } body.append(list, make('p', 'hint', (fingers ? 'Flick the stick, then hit SWORD or LIFT.' : 'Tap W A S D, then hit ← (sword) or ↑ (lift).') + ' Better swords open more combos. Each one needs some seconds before you can use it again, and the biggest need you to fight for a while first.'));
    } else {
      const owned = Object.keys(hero.own), list = make('div', 'bag'); if (!owned.length) list.append(make('p', 'hint', 'No gear yet. Beat all waves in a clearing to win some, or visit the shop.')); for (const id of owned) { const i = Loot.items[id], on = Object.values(hero.worn).includes(id), row = make('div', 'gear' + (on ? ' on' : '')); row.style.setProperty('--c', Loot.tiers[i.tier].color); const t = make('div'); t.append(make('b', '', i.name + (hero.own[id] > 1 ? ' +' + (hero.own[id] - 1) : '')), make('p', '', describe(id))); const need = !on && lacks(id); if (need) t.append(make('p', 'joke', 'Needs ' + need)); const wear = make('button', 'btn', on ? 'Take off' : 'Wear'); wear.disabled = !!need; wear.onclick = () => { Loot.wear(hero, id); fits(); save(); Sound.play('click'); render(); }; const up = make('button', 'btn'); if (hero.own[id] >= Loot.top(id)) { up.textContent = 'Best'; up.disabled = true; } else { up.textContent = `Improve: ${price(id)}`; up.disabled = coins < price(id); up.onclick = () => { coins -= price(id); hero.own[id]++; save(); Sound.play('unlock'); render(); }; } const off = press(selling === id ? `Sure? ${worth(id)}` : `Sell: ${worth(id)}`, 'btn', () => { if (selling !== id) { selling = id; render(); return; } selling = ''; sell(id); Sound.play('unlock'); render(); }); row.append(badge(id), icon(id), t, wear, up, off); list.append(row); } if (owned.length) body.append(make('p', 'hint', 'Grades go D, C, B, A, S, SS, then Perfect. Perfect gear is not out yet. Selling gives one copy back to the shop.'));
      body.append(list, make('p', 'hint', hero.own.moonfang ? 'Wear a sword and Moonfang together for the two-sword combos.' : 'They say there is a second sword. Sagittarius hides it, and he only brings it out from rank 2.'));
    }
  }
  function learn(id) { tree[id] = 1; save(); Sound.play('unlock'); render(); }
  function open(name) { if (name) tab = name; render(); }
  function setup() { for (const n of document.querySelectorAll('[data-tab]')) n.onclick = () => { open(n.dataset.tab); Sound.play('click'); }; }
  load();
  return { sign: k => signs[k] || k, sell, worth, get wins() { return wins; }, win(k) { wins[k] = 1; save(); }, host, leave, file, traits, gifts, level, raise, get free() { return free(); }, lacks, take, earn, power: i => power[i] === 1, all() { power = [1, 1, 1]; }, two, buy, cost, stock, choose, code, paste, get slot() { return slot; }, get name() { return name; }, set name(v) { name = cleanName(v); }, onchange(f) { changed = f; }, arts, branches, nodes, load, save, has, points, known, match, held, needs, show, stats, sum, fightsUp, gain, wonBoss, icon, describe, open, setup, learn, tick: id => { if (!seen[id]) { seen[id] = 1; save(); } }, get hero() { return hero; }, get rank() { return rank; }, set rank(v) { rank = Math.max(0, Math.min(top, v)); save(); }, get top() { return top; }, get coins() { return coins; }, set coins(v) { coins = v; soon(); }, set tree(v) { tree = v; }, wipe };
})();
