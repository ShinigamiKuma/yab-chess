// The 3D world (the Crown-World folder) as this game's story mode.
// It runs in a frame, because a browser gives every file its own storage. So this side owns the player, the coins and the save,
// and the 3D side only sends what changed. Its hero is `progress.world`, and its coins are `progress.coins`.
const Story = (() => {
  const page = 'Crown-World/index.html', $ = id => document.getElementById(id), isObject = v => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  const params = new URLSearchParams(location.search), wanted = params.has('story') || location.hash.startsWith('#world=');
  let turn = 0, frame = null, ready = false;
  const gift = () => store + ':world-gift', taken = () => store + ':world-taken';
  const get = key => { try { return localStorage.getItem(key); } catch { return null; } }, put = (key, value) => { try { localStorage.setItem(key, value); return true; } catch { return false; } };
  // Crown-World kept its own save before 2026-12-29. Opening that file sends the old hero here in the address, once per browser.
  function receive() {
    const [, text] = location.hash.match(/^#world=(.+)$/) || []; if (!text || location.protocol !== 'file:') return;
    try { const old = JSON.parse(decodeURIComponent(text)); if (isObject(old) && isObject(old.hero) && !get(taken()) && !get(gift())) put(gift(), JSON.stringify(old)); } catch { /* Not a hero. */ }
  }
  receive();
  if (wanted) try { history.replaceState(null, '', location.pathname); } catch { /* The address stays as it is. */ }
  // Coins of the old hero go in the one purse. If this player already has a 3D hero, the stronger one plays on and the other is kept beside it.
  function claim(sent) {
    if (get(taken())) return;
    let old = null; try { old = JSON.parse(get(gift()) || 'null'); } catch { /* Damaged. */ } old ||= sent;
    if (!isObject(old) || !isObject(old.hero) || !put(taken(), '1')) return;
    const { coins, name, ...hero } = old, mine = progress.world, might = one => (one.hero?.level || 1) * 1e6 + (one.hero?.xp || 0);
    if (!isObject(mine) || !isObject(mine.hero)) progress.world = hero;
    else if (might(hero) > might(mine)) { progress.world = hero; progress.worldBefore = mine; } else progress.worldBefore = hero;
    progress.coins = Coins.clean(Coins.have() + Coins.clean(coins)); save();
    try { localStorage.removeItem(gift()); } catch { /* It is marked as taken. */ }
  }
  const tell = message => frame?.contentWindow?.postMessage({ yab: 'chess', turn, ...message }, '*');
  const hand = () => tell({ do: 'load', name: progress.name, player: Vault.player, coins: Coins.have(), settings: { music: progress.settings.music, effects: progress.settings.effects }, world: isObject(progress.world) ? JSON.parse(JSON.stringify(progress.world)) : {} });
  function stored() { if (Vault.player) return true; try { return localStorage.getItem(store) === JSON.stringify(progress); } catch { return false; } }
  addEventListener('message', ({ source, data }) => {
    if (!frame || source !== frame.contentWindow || !isObject(data) || data.yab !== 'world') return;
    if (data.do === 'hello') { ready = true; $('story-back').hidden = true; claim(data.old); hand(); frame.focus(); return; }
    if (data.turn !== turn) return; // From before another player signed in.
    if (data.do === 'save' && isObject(data.world) && JSON.stringify(data.world).length < 1e5) {
      progress.world = data.world;
      if (Number.isInteger(data.gain)) progress.coins = Coins.clean(Coins.have() + data.gain);
      save(); tell({ do: 'kept', ok: stored() });
    } else if (data.do === 'leave') close();
    else if (data.do === 'file') Vault.backup(); // The save dialog, opened from the pause menu.
  });
  function load() {
    turn++; ready = false; frame?.remove(); $('story-back').hidden = false;
    frame = Object.assign(document.createElement('iframe'), { title: 'Story: Crown World', allow: 'autoplay; fullscreen; clipboard-write', src: page });
    $('story').prepend(frame);
  }
  function open() { if ($('story').open) return; Sound.rest(true); load(); $('story').showModal(); }
  function close() { frame?.remove(); frame = null; turn++; if ($('story').open) $('story').close(); Sound.rest(document.hidden); paintTitle(); $('go-story').focus({ preventScroll: true }); Backup.soon(); }
  $('go-story').addEventListener('click', open); $('story-back').addEventListener('click', close);
  $('story').addEventListener('cancel', event => event.preventDefault());
  document.addEventListener('visibilitychange', () => { if ($('story').open) Sound.rest(true); });
  // Another player's progress came in, so the 3D world starts again with theirs.
  return { wanted, open, close, refresh() { if ($('story').open) load(); }, get ready() { return ready; } };
})();
