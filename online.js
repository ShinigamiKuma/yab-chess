// Online play between two devices. The browsers talk directly to each other. A free public PeerJS
// server only introduces them, using the invite code. No accounts or chat.
// This file moves messages. game.js checks every move it receives against the rules.
const Online = (() => {
  const library = { src: 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js', integrity: 'sha256-rV2IcNHjiZFPnLqNNb4xPEMnxp7goiHkgum/diETb+U=' };
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', room = code => 'yab-crown-run-' + code;
  let peer = null, link = null, role = '', code = '', guest = '', tell = () => {}, session = 0, heard = 0, beat = 0, retry = 0;

  const random = length => [...crypto.getRandomValues(new Uint8Array(length))].map(n => letters[n % letters.length]).join('');
  const clean = text => String(text).toUpperCase().replace(/.*JOIN-/s, '').replace(/[^A-Z0-9]/g, '').slice(0, 8);
  function load() {
    if (window.Peer) return Promise.resolve();
    return new Promise((done, fail) => {
      const script = Object.assign(document.createElement('script'), { ...library, crossOrigin: 'anonymous', onload: done, onerror: () => { script.remove(); fail(new Error('offline')); } });
      document.head.append(script);
    });
  }
  // This browser's secret, so only the friend who joined first can come back to the same game.
  function secret() {
    try { let value = sessionStorage.getItem('yab-guest'); if (!value) sessionStorage.setItem('yab-guest', value = random(16)); return value; } catch { return guest ||= random(16); }
  }

  function adopt(next, id) {
    if (link && link !== next) { const old = link; link = null; old.close(); }
    link = next; heard = Date.now();
    next.on('data', data => { if (id !== session || link !== next || !data || typeof data !== 'object') return; heard = Date.now(); if (data.t !== 'ping') tell(String(data.t), data); });
    const gone = () => { if (id !== session || link !== next) return; link = null; tell('lost'); if (role === 'guest') again(id); };
    next.on('close', gone); next.on('error', gone);
    clearInterval(beat);
    // A phone that locks or changes network goes quiet without saying goodbye.
    beat = setInterval(() => { if (link !== next) return; if (Date.now() - heard > 15000) { gone(); next.close(); } else if (next.open) next.send({ t: 'ping' }); }, 4000);
    tell('linked');
  }
  function again(id, pause = 2500) { clearTimeout(retry); retry = setTimeout(() => { if (id === session && !link) knock(id); }, pause); }
  function knock(id) {
    if (id !== session || !peer) return;
    if (peer.disconnected && !peer.destroyed) { peer.reconnect(); again(id); return; }
    const next = peer.connect(room(code), { reliable: true, metadata: { guest: secret() } });
    if (!next) { again(id); return; }
    next.on('open', () => { if (id === session) adopt(next, id); });
    // Phone networks can need several seconds to connect.
    again(id, 9000);
  }

  async function start(as, wanted, listener) {
    stop();
    const id = session;
    role = as; code = wanted; tell = listener; guest = as === 'host' ? '' : guest;
    try { await load(); } catch { if (id === session) tell('failed', { why: 'Could not reach the internet. Check the connection and try again.' }); return; }
    if (id !== session) return;
    peer = as === 'host' ? new Peer(room(code)) : new Peer();
    peer.on('open', () => { if (id !== session) return; if (as === 'host') tell('waiting'); else if (!link) knock(id); });
    // The introduction server can drop while a game goes on. Stay reachable for a rejoin.
    peer.on('disconnected', () => { setTimeout(() => { if (id === session && peer && peer.disconnected && !peer.destroyed) peer.reconnect(); }, 1500); });
    peer.on('connection', next => {
      if (id !== session || as !== 'host') { next.close(); return; }
      const who = String(next.metadata?.guest || '');
      if (!who || guest && who !== guest) { next.on('open', () => { next.send({ t: 'full' }); setTimeout(() => next.close(), 500); }); return; }
      next.on('open', () => { if (id !== session || guest && who !== guest) { next.close(); return; } guest = who; adopt(next, id); });
    });
    peer.on('error', error => {
      if (id !== session) return;
      if (error.type === 'peer-unavailable') { if (role === 'guest' && !link) { tell('absent'); again(id); } }
      // After a page reload the old name can stay taken for a moment.
      else if (error.type === 'unavailable-id') { tell('busy'); setTimeout(() => { if (id === session) { const keep = guest; start(as, wanted, listener); guest = keep; } }, 5000); }
      else if (!link && ['network', 'server-error', 'socket-error', 'socket-closed', 'browser-incompatible'].includes(error.type)) tell('failed', { why: 'The connection service did not answer. Try again in a minute.' });
    });
  }
  function stop() {
    session++; clearInterval(beat); clearTimeout(retry);
    const [oldLink, oldPeer] = [link, peer];
    link = peer = null; role = code = '';
    if (oldLink) oldLink.close();
    if (oldPeer) oldPeer.destroy();
  }

  return {
    clean,
    host(listener, reuse = '', known = '') { const name = reuse || random(8); start('host', name, listener); guest = known; return name; },
    join(name, listener) { start('guest', clean(name), listener); },
    send(message) { if (link?.open) link.send(message); },
    leave() { const old = link; if (old?.open) old.send({ t: 'bye' }); session++; const [oldPeer] = [peer]; link = peer = null; clearInterval(beat); clearTimeout(retry); role = code = guest = ''; setTimeout(() => { old?.close(); oldPeer?.destroy(); }, 300); },
    cut() { link?.close(); }, // For tests: the line breaks, as on a bad network.
    get connected() { return Boolean(link?.open); },
    get role() { return role; }, get code() { return code; }, get guest() { return guest; }
  };
})();
