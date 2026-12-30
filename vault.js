// Players: a username and password, locked progress on this device, and a save file to carry it.
// There is no server. The password makes the key (PBKDF2), the key locks the progress (AES-GCM), and the password is never kept.
//
// Who owns which progress:
// - Guest: plain text under `store`, written by the game itself, and only while Vault.player is ''.
// - New player: the guest's progress moves into the player, and the plain copy is removed once the locked one is written.
// - Sign in or load a file: the guest's copy stays where it is and comes back at sign-out. No guest copy means a new start.
// - Sign out: the player's progress is written first. If that fails, the player stays signed in.
// - Two tabs: a tab writes only over the exact record it last saw. A tab with nothing new takes over the newer progress,
//   and a tab that also has something new asks the player which one to keep.
const Vault = (() => {
  const format = 'yab-save', version = 1, rounds = 600000, mostRounds = 2000000, cap = 1024 * 1024, gap = 250;
  const plain = text => Object.assign(new Error(text), { plain: true });
  const bytes = text => new TextEncoder().encode(text), random = size => crypto.getRandomValues(new Uint8Array(size));
  const pack = data => { let text = ''; for (const byte of new Uint8Array(data)) text += String.fromCharCode(byte); return btoa(text); };
  const unpack = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
  const safe = () => Boolean(globalThis.crypto?.subtle);

  // --- Locking and checking. Everything here also works in Node. ---
  const tidy = name => String(name ?? '').normalize('NFC').replace(/\s+/g, ' ').trim(), low = name => tidy(name).toLowerCase();
  const shaped = name => typeof name === 'string' && name === tidy(name) && [...name].length >= 2 && [...name].length <= 16 && /^[\p{L}\p{N}][\p{L}\p{M}\p{N} _.'-]*$/u.test(name);
  function wrongName(name) {
    if (!shaped(tidy(name))) return 'Use 2 to 16 letters or numbers for the username.';
    // Nicknames are cut at 14 letters, so look at the end of a longer name too.
    // The owner of a reserved nickname, proven with its code, may use it as a username too.
    const own = typeof nameKey !== 'undefined' && nameKey && Names.clean(progress.name) === Names.clean(name);
    if (!own && typeof Names !== 'undefined' && (Names.owner(tidy(name)) || Names.owner(tidy(name).slice(-Names.longest)))) return 'That name already belongs to someone. Please pick another. If it is yours, first type its code under Your player.';
    return '';
  }
  const wrongPassword = (password, again) => password.length < 6 ? 'Use at least 6 characters for the password.' : password.length > 200 ? 'That password is too long.' : password !== again ? 'The two passwords are not the same.' : '';
  const derive = async (password, salt, count) => crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: unpack(salt), iterations: count }, await crypto.subtle.importKey('raw', bytes(password.normalize('NFC')), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const bound = (name, iv) => ({ name: 'AES-GCM', iv, additionalData: bytes(JSON.stringify([format, version, name])) });
  const poison = new Set(['__proto__', 'constructor', 'prototype']);
  const parseSafe = text => JSON.parse(text, (key, value) => poison.has(key) ? undefined : value);
  const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  async function seal(who, text, saved) {
    const iv = random(12), data = await crypto.subtle.encrypt(bound(who.name, iv), who.key, bytes('{"saved":' + saved + ',"progress":' + text + '}'));
    const raw = JSON.stringify({ format, version, name: who.name, salt: who.salt, rounds: who.rounds, iv: pack(iv), data: pack(data) });
    if (raw.length > cap) throw plain('There is too much progress to save.');
    return raw;
  }
  // Checks a record before any slow work is done with it.
  function parse(raw) {
    if (typeof raw !== 'string' || raw.length > cap) throw plain('That file is too big to be a save.');
    let r; try { r = parseSafe(raw); } catch { /* Handled below. */ }
    if (!isObject(r) || r.format !== format) throw plain('That is not a YAB save file.');
    if (Number.isInteger(r.version) && r.version > version) throw plain('That save was made by a newer version of the game.');
    let sizes = []; try { sizes = [unpack(r.salt).length, unpack(r.iv).length, unpack(r.data).length]; } catch { /* Handled below. */ }
    if (r.version !== version || !shaped(r.name) || !Number.isInteger(r.rounds) || r.rounds < rounds || r.rounds > mostRounds || sizes[0] !== 16 || sizes[1] !== 12 || !(sizes[2] > 16)) throw plain('That save is damaged and cannot be used.');
    return { name: r.name, salt: r.salt, rounds: r.rounds, iv: r.iv, data: r.data };
  }
  async function open(record, key) {
    let text; try { text = await crypto.subtle.decrypt(bound(record.name, unpack(record.iv)), key, unpack(record.data)); } catch { throw plain('Wrong password, or the save is damaged.'); }
    let found; try { found = parseSafe(new TextDecoder().decode(text)); } catch { /* Handled below. */ }
    if (!isObject(found) || !isObject(found.progress)) throw plain('That save is damaged and cannot be used.');
    return { saved: found.saved > 0 && found.saved < 8e15 ? found.saved : 0, progress: found.progress };
  }
  const sorted = value => Array.isArray(value) ? value.map(sorted) : isObject(value) ? Object.fromEntries(Object.keys(value).sort().map(key => [key, sorted(value[key])])) : value;
  const alike = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

  // --- Who is playing, and writing their progress ---
  let store = '', read = () => ({}), apply = () => {}, changed = () => {}, me = null, dirty = false, timer = 0, wrote = -gap, leaving = false, trouble = '';
  const slot = name => store + ':player:' + low(name), last = () => store + ':last';
  const now = () => JSON.stringify(read());
  const get = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const drop = key => { try { localStorage.removeItem(key); } catch { /* Nothing was kept. */ } };
  const put = (key, value) => { try { localStorage.setItem(key, value); } catch { throw plain('This browser has no room to save, or saving is blocked.'); } };
  const guest = () => { try { const saved = parseSafe(get(store) || '{}'); return isObject(saved) ? saved : {}; } catch { return {}; } };
  const players = () => { const names = []; try { for (let i = 0; i < localStorage.length; i++) { const key = localStorage.key(i); if (key.startsWith(store + ':player:')) try { names.push(parse(get(key)).name); } catch { /* Skip a damaged one. */ } } } catch { /* Storage is blocked. */ } return names.sort((a, b) => a.localeCompare(b)); };

  // Keys and file handles cannot be text, so they live in IndexedDB.
  const shelf = (mode, work) => new Promise((yes, no) => {
    setTimeout(no, 3000, new Error('slow'));
    const ask = indexedDB.open(store + '-vault', 1);
    ask.onupgradeneeded = () => ask.result.createObjectStore('kept');
    ask.onerror = () => no(ask.error);
    ask.onsuccess = () => {
      const db = ask.result;
      try { const job = db.transaction('kept', mode), got = work(job.objectStore('kept')); job.oncomplete = () => { db.close(); yes(got.result); }; job.onabort = () => { db.close(); no(job.error); }; } catch (error) { db.close(); no(error); }
    };
  });
  const fetchKept = key => shelf('readonly', box => box.get(key)).catch(() => undefined);
  const keep = (key, value) => shelf('readwrite', box => box.put(value, key)).then(() => true, () => false);
  const forget = key => shelf('readwrite', box => box.delete(key)).catch(() => {});
  // Remembers the player's name always, and the key only when they want to stay signed in.
  async function remember(who, stay) {
    const kept = stay && await keep('signed', { name: who.name, key: who.key });
    if (!kept) await forget('signed');
    try { put(last(), (kept ? '+' : '-') + who.name); } catch { /* It will ask next time. */ }
    return !stay || kept;
  }
  async function unremember(name) { if (low(get(last())?.slice(1)) === low(name)) drop(last()); if (low((await fetchKept('signed'))?.name) === low(name)) await forget('signed'); }

  // One line for everything that reads or replaces a record, so two jobs never overtake each other.
  let line = Promise.resolve();
  const queue = job => { const done = line.then(job); line = done.catch(() => {}); return done; };
  async function write(force) {
    clearTimeout(timer); timer = 0;
    const who = me; if (!who || who.split) return;
    const text = now(); dirty = false;
    if (text === who.text && !force) return;
    try {
      const saved = Date.now(), raw = await seal(who, text, saved);
      if (get(slot(who.name)) !== who.raw) { dirty = true; return await catchUp(); }
      put(slot(who.name), raw); Object.assign(who, { raw, text, saved }); wrote = performance.now(); trouble = '';
    } catch (error) { dirty = true; throw error; }
  }
  const run = () => { clearTimeout(timer); timer = 0; return queue(() => write()).catch(worry); };
  function save() {
    if (!me) return;
    dirty = true;
    if (leaving || globalThis.document?.visibilityState === 'hidden') run();
    else if (!timer) timer = setTimeout(run, Math.max(0, gap - (performance.now() - wrote)));
  }
  async function settle() { do await write(); while (dirty && me && !me.split); if (me?.split) throw plain('First choose which progress to keep.'); }
  function use(who, progress) { me = who; dirty = false; try { apply(progress); } catch { toGuest(); throw plain('That save could not be used by the game.'); } who.text = now(); changed(); }
  function toGuest() { clearTimeout(timer); timer = 0; me = null; dirty = false; apply(guest()); changed(); }
  // Another tab wrote, removed or relocked this player.
  async function catchUp() {
    const who = me, raw = who && get(slot(who.name));
    if (!who || who.split || raw === who.raw) return;
    if (raw === null) return depart(who, 'This player was deleted in another tab.');
    let found; try { found = await open(parse(raw), who.key); } catch { return depart(who, 'The password was changed in another tab. Please sign in again.'); }
    if (!dirty || now() === who.text || alike(read(), found.progress)) { Object.assign(who, { raw, saved: found.saved }); use(who, found.progress); return; }
    who.split = true;
    ask('Two tabs, two saves', who.name + ' was also played in another tab. Which progress do you want to keep?', [['Keep this tab', 'Played just now'], ['Keep the other tab', 'Saved ' + when(found.saved, 'medium')]], true).then(pick => queue(async () => {
      if (me !== who) return;
      who.split = false;
      const latest = get(slot(who.name));
      if (pick === 0 && latest) { who.raw = latest; await write(true); } else { dirty = false; await catchUp(); }
      home('Kept. You can go on playing.');
    })).catch(worry);
  }
  function depart(who, note) { toGuest(); signIn(who.name, note); raise(); }
  function worry(error) { if (trouble || waiting) return; trouble = said(error); home('Your progress is not being saved. ' + trouble); raise(); }

  // --- What a player can do ---
  const create = (name, password, stay) => queue(async () => {
    name = tidy(name);
    const wrong = wrongName(name) || wrongPassword(password, password);
    if (wrong) throw plain(wrong);
    if (me) throw plain('Sign out first.');
    if (get(slot(name)) !== null) throw plain('That player is already on this device. Sign in instead.');
    const salt = pack(random(16)), who = { name, salt, rounds, raw: null, text: null, saved: 0, split: false, key: await derive(password, salt, rounds) };
    me = who;
    try { await write(true); } catch (error) { me = null; throw error; }
    if (me !== who) throw plain('That did not work. Please try again.');
    drop(store); const kept = await remember(who, stay); changed();
    // Firefox would ask a question here, and it keeps saves anyway.
    if (!/firefox/i.test(navigator.userAgent)) navigator.storage?.persist?.().catch(() => {});
    return kept;
  });
  async function unlock(name, password) {
    const raw = get(slot(name));
    if (raw === null) throw plain('No player with that name is on this device. Make a new player, or load a save file.');
    const record = parse(raw), key = await derive(password, record.salt, record.rounds), found = await open(record, key);
    return { who: { name: record.name, salt: record.salt, rounds: record.rounds, key, raw, text: null, saved: found.saved, split: false }, found };
  }
  async function enter(who, progress, stay) { if (me) await settle(); const kept = await remember(who, stay); if (me) await settle(); use(who, progress); return kept; }
  const signInAs = (name, password, stay) => queue(async () => { const { who, found } = await unlock(name, password); return enter(who, found.progress, stay); });
  const signOut = () => queue(async () => { if (!me) return; await settle(); if (me) await unremember(me.name); if (me) await settle(); toGuest(); });
  // choose(date here, date in the file) answers 'file', 'here' or '' for neither.
  async function load(record, password, stay, choose) {
    const key = await derive(password, record.salt, record.rounds), found = await open(record, key), mine = me && low(me.name) === low(record.name) ? me : null;
    let here = null, who = { name: record.name, salt: record.salt, rounds: record.rounds, key, raw: null, text: null, saved: 0, split: false };
    if (mine) { who = mine; here = { saved: mine.saved, progress: parseSafe(now()) }; }
    else if (get(slot(record.name)) !== null) try { const own = await unlock(record.name, password); who = own.who; here = own.found; } catch { throw plain(record.name + ' is already on this device with a different password. Sign in as ' + record.name + ' first, then load the file.'); }
    const pick = !here ? 'file' : alike(here.progress, found.progress) ? 'here' : await choose(here.saved, found.saved);
    if (!pick) return null;
    return queue(async () => {
      if (mine && me !== mine) throw plain('The player changed. Please try again.');
      if (pick === 'here') return mine ? true : enter(who, here.progress, stay);
      const raw = await seal(who, JSON.stringify(found.progress), found.saved);
      if (get(slot(who.name)) !== who.raw) throw plain('This player just changed in another tab. Please try again.');
      const old = who.raw;
      put(slot(who.name), raw); Object.assign(who, { raw, saved: found.saved });
      // When the game cannot use the file, the progress that was here comes back.
      try { if (!mine) return await enter(who, found.progress, stay); use(who, found.progress); return true; } catch (error) { if (get(slot(who.name)) === raw) { if (old) put(slot(who.name), old); else drop(slot(who.name)); } throw error; }
    });
  }
  const changePassword = (old, password) => queue(async () => {
    const who = me; if (!who) throw plain('Sign in first.');
    const wrong = wrongPassword(password, password); if (wrong) throw plain(wrong);
    await settle(); if (me !== who) throw plain('Please sign in again.');
    try { await open(parse(who.raw), await derive(old, who.salt, who.rounds)); } catch { throw plain('The old password is not right.'); }
    const salt = pack(random(16)), next = { name: who.name, salt, rounds, key: await derive(password, salt, rounds) }, text = now(), saved = Date.now(), raw = await seal(next, text, saved);
    if (get(slot(who.name)) !== who.raw) throw plain('This player just changed in another tab. Please try again.');
    put(slot(who.name), raw); Object.assign(who, next, { raw, text, saved });
    return remember(who, get(last())?.[0] === '+');
  });
  const remove = name => queue(async () => { const mine = me && low(me.name) === low(name); if (mine) { clearTimeout(timer); timer = 0; me = null; } drop(slot(name)); if (mine) toGuest(); await unremember(name); await forget('file:' + low(name)); });

  // --- Save files ---
  const fileName = (name, dated) => name.replace(/[^\p{L}\p{M}\p{N}_-]+/gu, '-') + (dated ? '-' + new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-') : '') + '.yabsave';
  const gaveUp = error => error?.name === 'AbortError';
  // Answers with a sentence for the player. `sure` is asked before replacing a file that changed since it was last written here.
  async function toFile(asNew, sure) {
    const who = me; if (!who) throw plain('Sign in first.');
    if (globalThis.document?.visibilityState !== 'hidden') await queue(() => write()).catch(() => {}); // The file can still be made when this device is full.
    if (me !== who) throw plain('Please sign in again.');
    const raw = await seal(who, now(), Date.now()), iv = JSON.parse(raw).iv, shelfKey = 'file:' + low(who.name);
    if (globalThis.showSaveFilePicker) {
      const kept = asNew ? null : who.file || await fetchKept(shelfKey);
      let handle = kept?.handle;
      if (handle) try {
        if (await handle.queryPermission({ mode: 'readwrite' }) !== 'granted' && await handle.requestPermission({ mode: 'readwrite' }) !== 'granted') return 'The browser was not allowed to change that file, so nothing was saved to it. Try again, or use "Save as a new file".';
        const there = await handle.getFile(), other = there.size <= cap ? await there.text() : '';
        let same = !there.size; try { same ||= JSON.parse(other).iv === kept.iv; } catch { /* It is something else now. */ }
        if (!same && !await sure(handle.name)) return 'Nothing was saved to the file.';
      } catch (error) { if (error?.name !== 'NotFoundError') throw error; handle = null; }
      const again = Boolean(handle);
      if (!handle) try { handle = await showSaveFilePicker({ suggestedName: fileName(who.name, asNew), types: [{ description: 'YAB save', accept: { 'application/json': ['.yabsave'] } }] }); } catch (error) {
        if (gaveUp(error)) return 'Nothing was saved to a file.';
        handle = null; // Not allowed here, so use a normal download.
      }
      if (handle) {
        const pen = await handle.createWritable(); await pen.write(raw); await pen.close();
        who.file = { handle, iv, name: handle.name, when: Date.now() };
        const held = await keep(shelfKey, who.file);
        return (again ? 'Saved over ' : 'Saved to ') + handle.name + '.' + (held ? '' : ' This browser may ask for the file again next time.');
      }
    }
    const name = fileName(who.name, true), file = new File([raw], name, { type: 'application/octet-stream' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) try {
      await navigator.share({ files: [file] }); await keep(shelfKey, { name, when: Date.now() });
      return 'This is a new copy called ' + name + '. Older copies did not change, so load the newest one.';
    } catch (error) { if (gaveUp(error)) return 'Nothing was saved to a file.'; /* Otherwise use a normal download. */ }
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name });
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    await keep(shelfKey, { name, when: Date.now() });
    return 'Your browser is saving a new copy called ' + name + '. Look in Downloads. Older copies did not change, so load the newest one.';
  }
  async function readFile(file) { if (file.size > cap) throw plain('That file is too big to be a save.'); return parse(await file.text()); }

  // --- The dialog ---
  let dialog, body, note, busy = false, waiting = null, view = 0;
  const node = id => document.getElementById('vault-' + id);
  const when = (time, timeStyle = 'short') => time ? new Date(time).toLocaleString([], { dateStyle: 'medium', timeStyle }) : 'at an unknown time';
  const said = error => error?.plain ? error.message : 'Something went wrong. Please try again.';
  const tell = (text, bad) => { note.textContent = text || ''; note.classList.toggle('vault-bad', Boolean(bad)); if (text) note.scrollIntoView({ block: 'nearest' }); };
  const button = (id, text, kind = '', small = '') => `<button type="button" class="big ${kind}" id="vault-${id}"><b>${text}</b>${small && `<small>${small}</small>`}</button>`;
  const field = (id, text, auto, kind = 'password') => `<label class="vault-field" for="vault-${id}">${text}<input id="vault-${id}" name="${id}" type="${kind}" autocomplete="${auto}" autocapitalize="none" autocorrect="off" spellcheck="false" aria-describedby="vault-note" required></label>`;
  const stayBox = '<label class="check vault-wide"><input type="checkbox" id="vault-stay" checked> Stay signed in on this device</label>';
  const peek = '<button type="button" class="vault-peek" id="vault-peek" aria-pressed="false">Show password</button>';
  const form = (inside, go, back = 'Back') => `<form id="vault-form" class="vault-grid" novalidate>${inside}<div class="vault-ends vault-wide"><button class="big hot" id="vault-go"><b>${go}</b></button>${button('back', back)}</div></form>`;
  function build() {
    if (dialog) return;
    dialog = Object.assign(document.createElement('dialog'), { id: 'vault', className: 'vault-dialog' });
    dialog.setAttribute('aria-labelledby', 'vault-title');
    dialog.innerHTML = '<h2 id="vault-title" tabindex="-1"></h2><div id="vault-body"></div><p id="vault-note" class="vault-note" role="status"></p>';
    document.body.append(dialog); body = node('body'); note = node('note');
    // Typing a name must not move a fighter.
    for (const kind of ['keydown', 'keyup', 'keypress']) dialog.addEventListener(kind, event => event.stopPropagation());
    dialog.addEventListener('cancel', event => { if (waiting ? waiting.must : busy) event.preventDefault(); });
    dialog.addEventListener('close', () => { if (dialog.open) return; if (waiting?.must) return raise(); answer(-1); body.replaceChildren(); });
  }
  function raise() { build(); if (!body.firstChild) home(); if (dialog.open) return; dialog.showModal(); focus(); }
  function focus() { const first = matchMedia('(pointer: coarse)').matches || !body.querySelector('input:not([type=checkbox]):not([readonly])') ? node('title') : [...body.querySelectorAll('input:not([type=checkbox]):not([readonly])')].find(input => !input.value) || body.querySelector('input'); first.focus(); }
  function show(title, html, clicks = {}, text = '') {
    build(); view++; node('title').textContent = title; body.innerHTML = html; tell(text);
    for (const id in clicks) node(id)?.addEventListener('click', clicks[id]);
    node('peek')?.addEventListener('click', event => { const on = event.target.getAttribute('aria-pressed') !== 'true'; event.target.setAttribute('aria-pressed', on); event.target.textContent = on ? 'Hide password' : 'Show password'; body.querySelectorAll('input[autocomplete$=password]').forEach(input => { input.type = on ? 'text' : 'password'; }); });
    dialog.scrollTop = 0; if (dialog.open) focus();
  }
  // One job at a time. The buttons stay focusable, but pressing them does nothing until it is done.
  async function work(text, job) {
    if (busy) return;
    busy = true; dialog.setAttribute('aria-busy', 'true'); tell(text);
    try { await job(); } catch (error) { if (waiting) answer(-1); tell(said(error), true); } finally { busy = false; dialog.removeAttribute('aria-busy'); }
  }
  const submit = job => node('form').addEventListener('submit', event => { event.preventDefault(); job(); });
  const go = next => () => { if (!busy) next(); };
  const welcome = kept => home('Hello, ' + me.name + '! Your progress saves by itself.' + (kept ? '' : ' This browser cannot keep you signed in, so it will ask for your password next time.'));
  function ask(title, text, choices, must = false) {
    return new Promise(done => {
      answer(-1); waiting = { done, must }; build(); dialog.removeAttribute('aria-busy');
      show(title, '<p id="vault-text"></p><div class="vault-list" id="vault-choices"></div>'); node('text').textContent = text;
      node('choices').append(...choices.map(([name, small], index) => { const one = document.createElement('button'); one.type = 'button'; one.className = 'big'; one.append(Object.assign(document.createElement('b'), { textContent: name }), Object.assign(document.createElement('small'), { textContent: small })); one.addEventListener('click', () => answer(index)); return one; }));
      raise();
    });
  }
  function answer(index) { const was = waiting; waiting = null; if (was && busy) dialog.setAttribute('aria-busy', 'true'); was?.done(index); }

  function home(text = '') {
    if (!safe()) return show('Players', '<p>This browser cannot lock a save with a password here, so players are switched off. You can still play as a guest.</p>' + button('close', 'Close', 'hot'), { close: () => dialog.close() }, text);
    if (!me) return show('Players', `<p>You are playing as a guest. Your progress is only in this browser, without a name on it.</p><div class="vault-list">${button('new', 'Save my game', 'hot', 'Nickname and password. Keeps what you have now')}${button('in', 'Sign in', '', 'I saved on this device before')}${button('load', 'Load a file', '', 'I have a save file from another device')}${button('close', 'Close')}</div>`, { new: go(newPlayer), in: go(() => signIn()), load: go(choose), close: () => dialog.close() }, text);
    show('Playing as ' + me.name, `<p id="vault-dates"></p><div class="vault-list">${button('file', 'Save to file', 'hot', 'Do this before you leave')}${button('copy', 'Save as a new file')}${button('load', 'Load a file')}${button('out', 'Sign out')}${button('change', 'Change password', 'slim')}${button('delete', 'Delete player', 'slim')}${button('close', 'Close', 'vault-wide')}</div>`, {
      file: () => work('Saving...', () => store2file(false)), copy: () => work('Saving...', () => store2file(true)), load: go(choose),
      out: () => work('Saving and signing out...', async () => { const { name } = me; await signOut(); home(name + ' is saved and signed out.'); }), change: go(change), delete: go(() => erase(me.name)), close: () => dialog.close()
    }, text);
    dates();
  }
  async function dates() { const mine = view, who = me, file = who.file || await fetchKept('file:' + low(who.name)); if (mine === view) node('dates').textContent = 'On this device: saved ' + when(who.saved) + '. ' + (file ? 'Last file: ' + when(file.when) + '.' : 'No save file made here yet.'); }
  async function store2file(asNew) {
    const text = await toFile(asNew, async name => await ask('Replace this file?', name + ' was changed somewhere else since you last saved to it here.', [['Replace it', 'With the progress you have now'], ['Leave it alone', 'You can save as a new file instead']]) === 0);
    home(text);
  }
  const check = wrong => { if (wrong) tell(wrong, true); return !wrong; };
  function newPlayer() {
    show('Save my game', form(`<p class="vault-wide">Pick your nickname and a password. That is all: from then on the game saves by itself.</p>${field('name', 'Nickname', 'username', 'text')}<div id="vault-family" hidden>${field('code', 'Family code, only this once', 'off', 'text')}</div>${field('pass', 'Password, 6 or more characters', 'new-password')}${field('again', 'Password again', 'new-password')}${peek}<p class="vault-warn vault-wide">Nobody can get back a forgotten password, not even us. Pick one you do not use anywhere else.</p>${stayBox}`, 'Save my game'), { back: go(() => home()) });
    // The nickname of the game is also the name of the save. A family nickname asks for its code.
    const family = () => { node('family').hidden = typeof Names === 'undefined' || !Names.owner(node('name').value); }; node('code').required = false; node('name').maxLength = 14; if (typeof progress !== 'undefined') node('name').value = progress.name; node('name').addEventListener('input', family); family();
    submit(() => { const name = node('name').value, password = node('pass').value, code = node('code').value; if (check(wrongPassword(password, node('again').value))) work('Making your player...', async () => {
      // The nickname goes on first: a family one is proven with its code, and only then may the save carry it.
      const put = typeof tryNickname === 'function' ? await tryNickname(name, code) : null; if (typeof put === 'string') throw plain(put); if (get(slot(tidy(name))) !== null) throw plain('There is already a save called ' + tidy(name) + ' here. Press Back, then Sign in.'); put?.();
      const wrong = wrongName(name); if (wrong) throw plain(wrong); welcome(await create(name, password, node('stay').checked)); tell('Hello, ' + me.name + '! One last step: press Save to file. That file brings everything back if this browser is ever cleared.'); }); });
  }
  function signIn(name = '', text = '') {
    show('Sign in', form(`<div class="vault-names vault-wide" id="vault-names" role="group" aria-label="Players on this device"></div>${field('name', 'Username', 'username', 'text')}${field('pass', 'Password', 'current-password')}${peek}<button type="button" class="vault-link" id="vault-lost">Forgot the password?</button>${stayBox}`, 'Sign in'), { back: go(() => home()), lost: go(() => lost(node('name').value)) }, text);
    node('name').value = name;
    node('names').append(...players().map(one => { const pick = Object.assign(document.createElement('button'), { type: 'button', textContent: one }); pick.addEventListener('click', () => { node('name').value = one; node('pass').focus(); }); return pick; }));
    submit(() => { const name = node('name').value, password = node('pass').value; if (check(!tidy(name) ? 'Type your username.' : !password ? 'Type your password.' : '')) work('Unlocking...', async () => welcome(await signInAs(name, password, node('stay').checked))); });
  }
  function lost(name) {
    const there = shaped(tidy(name)) && get(slot(name)) !== null;
    show('Forgot the password?', `<p>Nobody can open the save without its password. Try the passwords you may have used.</p><p>${there ? 'You can also delete this player here and start again. Your save files are not touched.' : 'To start again, make a new player with another name.'}</p><div class="vault-list">${button('back', 'Try again', 'hot')}${there ? button('delete', 'Delete player', 'slim') : ''}</div>`, { back: go(() => signIn(name)), delete: go(() => erase(tidy(name))) });
  }
  async function choose() {
    if (globalThis.showOpenFilePicker) {
      let handle; try { [handle] = await showOpenFilePicker(); } catch (error) { if (gaveUp(error)) return; }
      if (handle) return work('Reading...', async () => locked(await readFile(await handle.getFile()), handle));
    }
    const input = Object.assign(document.createElement('input'), { type: 'file', id: 'vault-input', hidden: true });
    input.addEventListener('change', () => { const file = input.files[0]; input.remove(); if (file) work('Reading...', async () => locked(await readFile(file))); });
    node('input')?.remove(); body.append(input); input.click();
  }
  function locked(record, handle) {
    const mine = me && low(me.name) === low(record.name);
    show('Unlock the save', form(`${field('name', 'Username', 'username', 'text')}${field('pass', 'Password of this file', 'current-password')}${peek}${mine ? '' : stayBox}`, 'Load'), { back: go(() => home()) });
    Object.assign(node('name'), { value: record.name, readOnly: true }); if (dialog.open) focus();
    submit(() => { const password = node('pass').value, stay = node('stay')?.checked; if (check(password ? '' : 'Type the password.')) work('Unlocking...', async () => {
      const kept = await load(record, password, stay, async (here, there) => ['here', 'file'][await ask('Which progress?', record.name + ' already has different progress on this device. The one you do not pick is replaced.', [['Keep this device', 'Saved ' + when(here, 'medium')], ['Use the file', 'Saved ' + when(there, 'medium')], ['Cancel', 'Change nothing']])] || '');
      if (kept === null) return home('Nothing was changed.');
      // The next "Save to file" goes back into the file that was opened.
      if (handle) { me.file = { handle, iv: record.iv, name: handle.name, when: Date.now() }; await keep('file:' + low(me.name), me.file); }
      welcome(kept);
    }); });
  }
  function change() {
    show('Change password', form(`${field('name', 'Username', 'username', 'text')}${field('old', 'Old password', 'current-password')}${field('pass', 'New password, 6 or more characters', 'new-password')}${field('again', 'New password again', 'new-password')}${peek}<p class="vault-warn vault-wide">Nobody can get back a forgotten password. Files you saved before still open with the old one.</p>`, 'Change password'), { back: go(() => home()) });
    Object.assign(node('name'), { value: me.name, readOnly: true }); if (dialog.open) focus();
    submit(() => { const password = node('pass').value; if (check(wrongPassword(password, node('again').value))) work('Changing...', async () => { await changePassword(node('old').value, password); home('Your password is changed. Save to a file again so the file uses it too.'); }); });
  }
  function erase(name) {
    show('Delete player', form(`<p class="vault-wide" id="vault-text"></p>${field('sure', 'Type the username to delete it', 'off', 'text')}`, 'Delete for good', 'Keep player'), { back: go(() => home()) });
    node('text').textContent = 'This removes ' + name + ' and all of their progress from this device. It cannot be undone. Save files you made are not touched.';
    submit(() => { if (check(low(node('sure').value) === low(name) ? '' : 'Type ' + name + ' to delete this player.')) work('Deleting...', async () => { await remove(name); home(name + ' is deleted from this device.'); }); });
  }

  async function init(options) {
    ({ store, read, apply, changed } = options);
    if (!safe()) return;
    if (globalThis.document) {
      addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { if (dirty) run(); } else queue(catchUp).catch(worry); }, true);
      addEventListener('pagehide', () => { leaving = true; if (dirty) run(); });
      addEventListener('pageshow', () => { leaving = false; });
      addEventListener('storage', event => {
        // Another tab moved the guest's progress into a player, so this tab must not write it back.
        if (!me) { if (event.key === store && event.newValue === null) queue(() => { if (!me) toGuest(); }).catch(worry); return; }
        if (event.key === slot(me.name)) { if (document.visibilityState !== 'hidden') queue(catchUp).catch(worry); }
        else if (event.key === last() && event.newValue === null && low(event.oldValue?.slice(1)) === low(me.name)) signOut().then(() => { home('You signed out in another tab.'); raise(); }, worry);
      });
    }
    const known = get(last()), name = known?.slice(1);
    if (!name || get(slot(name)) === null) return;
    if (known[0] === '+') try {
      const signed = await fetchKept('signed'), raw = get(slot(name)), record = parse(raw);
      if (low(signed?.name) === low(name)) { const found = await open(record, signed.key); use({ name: record.name, salt: record.salt, rounds: record.rounds, key: signed.key, raw, text: null, saved: found.saved, split: false }, found.progress); return; }
    } catch { me = null; /* The password changed, so ask for it. */ }
    // Asked a moment later, so it opens on top of whatever the game shows first.
    if (globalThis.document) setTimeout(() => { if (!me) { signIn(name, 'Welcome back! Type your password, or press Back to play as a guest.'); raise(); } });
  }
  return {
    init, save, get player() { return me?.name || ''; },
    // The last save file made or opened here, and the shortest way to a new one. A guest makes a player first.
    lastFile: async () => me && (me.file || await fetchKept('file:' + low(me.name))),
    backup() { this.open(); if (waiting || busy) return; if (me) work('Saving...', () => store2file(false)); else newPlayer(); },
    // Called again, it comes back to the top of any dialog opened after it.
    open() { build(); if (dialog.open) dialog.close(); if (!waiting && !busy) home(); raise(); },
    core: { rounds, cap, tidy, wrongName, wrongPassword, derive, seal, parse, unseal: open, create, signIn: signInAs, signOut, load, changePassword, remove, toFile, players, flush: () => queue(settle) } // For the tests.
  };
})();
if (typeof module !== 'undefined') module.exports = Vault;
