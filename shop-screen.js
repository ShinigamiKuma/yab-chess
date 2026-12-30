// The Pawn Shop's screen. The numbers are in shop.js.
const Stall = (() => {
  const node = id => document.getElementById(id), { items, tiers, best } = Loot, { supplies, coats, jobs } = Shop;
  const make = (tag, props = {}, ...children) => { const made = Object.assign(document.createElement(tag), props); made.append(...children); return made; };
  const tabs = { gear: 'Gear', supplies: 'Supplies', upgrade: 'Upgrade', colors: 'Colors', bounties: 'Bounties' };
  const words = {
    hello: ['Welcome to the Pawn Shop! Yes, I am a pawn. No, I am not for sale.', 'Everything here fell off a chariot. Legally.', 'You break it, you promote it.', 'I was going to be a queen. Then I saw the rent.'],
    buy: ['Pleasure doing business!', 'No refunds. I ate the receipt.', 'Good choice. My cousin lost a fight to that.'],
    upgrade: ['I hit it with a hammer. It liked it.', 'Sharper! Or heavier. One of those.']
  };
  let tab = 'gear', line = '';
  const speak = kind => { line = words[kind][Math.floor(Math.random() * words[kind].length)]; };
  const mine = () => Shop.refresh(progress.shop, Quest.hero), gold = n => n.toLocaleString('en-US');
  const spend = cost => { progress.coins = Coins.clean(Coins.have() - cost); };

  // A button that costs coins. Dear things ask once more, so a slip of the thumb costs nothing.
  function buy(key, cost, label, work) {
    const button = make('button', { type: 'button', className: 'buy' }), short = cost - Coins.have(); button.dataset.key = key;
    const say = () => { button.replaceChildren(make('span', { textContent: label }), make('b', { textContent: short > 0 ? gold(short) + ' short' : gold(cost) })); };
    say(); button.disabled = short > 0; let sure = 0;
    button.addEventListener('click', () => {
      if (cost >= 100 && !sure) { button.replaceChildren(make('span', { textContent: 'Sure?' }), make('b', { textContent: gold(cost) })); button.classList.add('sure'); sure = setTimeout(() => { sure = 0; button.classList.remove('sure'); say(); }, 3500); return; }
      clearTimeout(sure); if (Coins.have() < cost) return;
      spend(cost); work(); Quest.keep(); Sound.play('unlock'); paint(key);
    });
    return button;
  }
  const tile = (icon, name, sub, about, end, color = '') => { const made = make('div', { className: 'loot' }, icon, make('b', { textContent: name }), make('em', { textContent: sub }), make('small', { textContent: about })); if (color) made.style.setProperty('--tier', color); if (end) made.append(end); return made; };
  const tag = text => make('i', { textContent: text });

  const pages = {
    gear() {
      const shop = mine(), { hero } = Quest;
      return [...Shop.shelf(shop).map(({ id, price, sale }) => {
        const item = items[id], level = hero.own[id] || 0, sold = shop.sold.includes(id);
        const end = sold ? tag('SOLD') : level >= Loot.top(id) ? tag(level >= best ? 'BEST' : 'YOURS') : buy('gear-' + id, price, level ? 'Upgrade' : 'Buy', () => { shop.sold.push(id); Loot.take(hero, id); speak('buy'); });
        return tile(Quest.art(item.art), item.name + (level > 1 ? ' +' + (level - 1) : ''), tiers[item.tier].name + (sale && !sold && level < Loot.top(id) ? ' · 25% off today' : '') + (level && level < Loot.top(id) ? ' · you have it' : ''), [Quest.effects(id, Math.min(best, level + (sold ? 0 : 1)) || 1), item.about].filter(Boolean).join('. '), end, tiers[item.tier].color);
      }), make('p', { className: 'shop-foot' }, make('span', { textContent: 'New gear every day. Crown Relics are never for sale: only the boss drops them.' }), buy('again', Shop.again(shop), 'New shelf', () => { shop.roll++; shop.sold = []; speak('hello'); }))];
    },
    supplies() {
      const shop = mine();
      return [...Object.entries(supplies).map(([id, { name, price, about, art }]) => {
        const have = shop.bag[id], end = make('div', { className: 'buys' }, have >= Shop.most ? tag('FULL') : buy('supply-' + id, price, 'Buy', () => { shop.bag[id]++; speak('buy'); }));
        const pack = make('button', { type: 'button', className: 'pack', textContent: shop.pack[id] ? 'Taking it' : 'Left home' }); pack.dataset.key = 'pack-' + id; pack.setAttribute('aria-pressed', shop.pack[id]); pack.setAttribute('aria-label', 'Take ' + name + ' to the next fight');
        pack.addEventListener('click', () => { shop.pack[id] = !shop.pack[id]; save(); paint('pack-' + id); }); end.append(pack);
        return tile(Quest.art(art), name, 'You have ' + have + ' of ' + Shop.most, about, end, '#7de8ff');
      }), make('p', { className: 'shop-foot' }, make('span', { textContent: 'You take one of each to every World 1 fight. Press "Taking it" to leave one at home.' }))];
    },
    upgrade() {
      const { hero } = Quest, ids = Object.keys(items).filter(id => hero.own[id]);
      if (!ids.length) return [make('p', { className: 'shop-foot' }, make('span', { textContent: 'You have no gear yet. Clear the first stage and bring me something to hit with a hammer.' }))];
      return ids.map(id => {
        const item = items[id], level = hero.own[id], cost = Shop.upgrade(hero, id), now = Quest.effects(id, level), next = Quest.effects(id, Math.min(best, level + 1)), about = !now ? 'Its element hits stay the same, so there is nothing to upgrade.' : cost ? now + '. Next: ' + next : now;
        return tile(Quest.art(item.art), item.name + (level > 1 ? ' +' + (level - 1) : ''), tiers[item.tier].name + ' · level ' + level + ' of ' + best, about, !now ? tag('') : cost ? buy('up-' + id, cost, 'Upgrade', () => { hero.own[id]++; speak('upgrade'); }) : tag('BEST'), tiers[item.tier].color);
      });
    },
    colors() {
      const shop = mine(), piece = progress.room.piece.toUpperCase();
      const look = (id, name, about, cloth, end, light) => { const canvas = make('canvas', { width: 60, height: 84 }); Fighters.preview(canvas, piece, cloth); const made = tile(canvas, name, id && !shop.coats.includes(id) ? 'Looks only' : 'Yours', about, end, light || '#b9c0cc'); made.classList.add('tall'); return made; };
      const wear = id => { const on = shop.coat === id, button = make('button', { type: 'button', className: 'pack', textContent: on ? 'Wearing' : 'Wear' }); button.dataset.key = 'coat-' + id; button.setAttribute('aria-pressed', on); button.addEventListener('click', () => { shop.coat = id; save(); paint('coat-' + id); }); return button; };
      return [look('', 'Own colors', 'What each fighter normally wears.', '', wear('')), ...Object.entries(coats).map(([id, { name, price, cloth, light }]) => look(id, name, 'Clothes and hit light, for all six fighters.', cloth, shop.coats.includes(id) ? wear(id) : buy('coat-' + id, price, 'Buy', () => { shop.coats.push(id); shop.coat = id; speak('buy'); }), light[0]))];
    },
    bounties() {
      const shop = mine(), all = shop.jobs.every(job => job.n >= jobs[job.id].goal);
      return [...shop.jobs.map(({ id, n }) => { const { text, goal, coins } = jobs[id], done = n >= goal, made = make('div', { className: 'job' + (done ? ' done' : '') }, make('b', { textContent: text }), make('em', { textContent: done ? 'Paid ' + coins : '+' + coins }), make('span', { className: 'bar' }, make('i')), make('small', { textContent: n + ' of ' + goal })); made.querySelector('i').style.width = n / goal * 100 + '%'; return made; }),
        make('p', { className: 'shop-foot' }, make('span', { textContent: all ? 'All done, bonus paid. New ones tomorrow!' : 'Finish all three for ' + Shop.bonus + ' more. They pay by themselves, and new ones come tomorrow.' }))];
    }
  };
  // The stall: an awning, today's shelf and the owner behind the counter.
  function scene() {
    const canvas = node('shop-scene'), c = canvas.getContext('2d'), fill = (color, x, y, w, h) => { c.fillStyle = color; c.fillRect(x, y, w, h); }; c.imageSmoothingEnabled = false;
    fill('#3a2030', 0, 0, 320, 84); for (let y = 16; y < 84; y += 8) for (let x = -8 + y % 16; x < 320; x += 16) fill('#46283a', x + 1, y + 1, 14, 6);
    for (const [x, wide] of [[14, 110], [196, 110]]) { fill('#160c18', x - 2, 50, wide + 4, 6); fill('#a8703f', x, 50, wide, 3); }
    Shop.shelf(mine()).forEach(({ id }, i) => { const x = [26, 76, 208, 258][i]; fill('#ffce5a22', x - 5, 17, 34, 33); c.drawImage(Quest.art(items[id].art), x, 26, 24, 24); });
    const pawn = make('canvas', { width: 60, height: 84 }); Fighters.preview(pawn, 'P', '#2f8a52'); c.drawImage(pawn, 115, -36, 90, 126);
    fill('#160c18', 0, 64, 320, 20); fill('#7a4a2c', 0, 66, 320, 18); fill('#b07a45', 0, 66, 320, 3); for (let x = 20; x < 320; x += 40) fill('#5e3520', x, 69, 2, 15);
    for (let i = 0; i < 9; i++) { fill('#140d1a', 200 + i % 3 * 9 - 1, 61 - Math.floor(i / 3) * 3, 10, 5); fill('#ffce5a', 200 + i % 3 * 9, 62 - Math.floor(i / 3) * 3, 8, 3); }
    for (let i = 0; i < 20; i++) { fill(i % 2 ? '#f4e8d8' : '#c3382c', i * 16, 0, 16, 10); fill(i % 2 ? '#f4e8d8' : '#c3382c', i * 16 + 2, 10, 12, 3); fill('#0004', i * 16, 0, 16, 2); }
  }
  function paint(focus) {
    const at = node('shop').scrollTop;
    node('shop-coins').textContent = gold(Coins.have()) + ' coins'; node('shop-line').textContent = line;
    [...node('shop-tabs').children].forEach(button => button.setAttribute('aria-pressed', button.dataset.tab === tab));
    node('shop-goods').replaceChildren(...pages[tab]()); node('shop-goods').className = 'loots page-' + tab; scene();
    node('shop').scrollTop = at; if (focus) (node('shop-goods').querySelector(`[data-key="${focus}"]:not(:disabled)`) || node('shop-tabs').querySelector('[aria-pressed=true]')).focus({ preventScroll: true });
  }
  function open(first = tab) { tab = pages[first] ? first : 'gear'; speak('hello'); paint(); if (document.body.dataset.screen !== 'shop') { show('shop'); node('shop').scrollTop = 0; } }
  node('shop-tabs').append(...Object.entries(tabs).map(([id, name]) => { const button = make('button', { type: 'button', textContent: name }); button.dataset.tab = id; button.addEventListener('click', () => { tab = id; paint(); }); return button; }));
  node('go-shop').addEventListener('click', () => open());
  node('reward-shop').addEventListener('click', () => { node('reward').close(); open(); });
  node('room-shop').addEventListener('click', () => { node('brawl-leave').click(); open(); });
  node('shop-back').addEventListener('click', Quest.open);
  return { open, paint };
})();
