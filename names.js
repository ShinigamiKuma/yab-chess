// Nicknames. Anyone can pick a free one. Names in reserved.js belong to one person each.
// A reserved name has a lock (a signing key) that only opens with its owner's code. Online, the owner's browser signs a
// fresh challenge from the friend's browser, so a changed copy of the game cannot use the name either.
// The codes are never in these files. Game-Kit/family-names.mjs makes them.
const Names = (() => {
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', longest = 14, rounds = 300000, kind = { name: 'ECDSA', namedCurve: 'P-256' }, sign = { name: 'ECDSA', hash: 'SHA-256' };
  const pack = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))), unpack = text => Uint8Array.from(atob(text), c => c.charCodeAt(0)), bytes = text => new TextEncoder().encode(text);
  // Capital letters, numbers, single spaces and dashes.
  const clean = text => String(text ?? '').toUpperCase().replace(/[^A-Z0-9 -]/g, '').replace(/\s+/g, ' ').trim().slice(0, longest).trim();
  // Names that look alike count as the same: Y0GI-BEAR is YOGI BEAR.
  const bare = text => clean(text).replace(/[^A-Z0-9]/g, '').replace(/[01L3458]/g, c => ({ 0: 'O', 1: 'I', L: 'I', 3: 'E', 4: 'A', 5: 'S', 8: 'B' })[c]).replace(/(.)\1+/g, '$1');
  const owner = name => reserved.find(entry => bare(name).includes(bare(entry.name)));
  const exact = (entry, name) => entry.name === clean(name);
  const secret = code => String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const lock = async (code, salt) => crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, await crypto.subtle.importKey('raw', bytes(secret(code)), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  // The key that proves a reserved name, or null when the code is wrong.
  async function open(entry, code) {
    try { return await crypto.subtle.importKey('pkcs8', await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unpack(entry.iv) }, await lock(code, unpack(entry.salt)), unpack(entry.shut)), kind, false, ['sign']); } catch { return null; }
  }
  const prove = async (key, text) => pack(await crypto.subtle.sign(sign, key, bytes(text)));
  async function check(entry, text, proof) {
    if (typeof proof !== 'string' || proof.length > 200) return false;
    try { return await crypto.subtle.verify(sign, await crypto.subtle.importKey('raw', unpack(entry.key), kind, false, ['verify']), unpack(proof), bytes(text)); } catch { return false; }
  }
  // Makes a lock and its code. The entry may be public. The code may not.
  async function make(name) {
    const pair = await crypto.subtle.generateKey(kind, true, ['sign', 'verify']), salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    let code = ''; while (code.length < 12) { const n = crypto.getRandomValues(new Uint8Array(1))[0]; if (n < 248) code += letters[n % 31]; }
    const shut = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await lock(code, salt), await crypto.subtle.exportKey('pkcs8', pair.privateKey));
    return { code: code.match(/.{4}/g).join('-'), entry: { name: clean(name), key: pack(await crypto.subtle.exportKey('raw', pair.publicKey)), salt: pack(salt), iv: pack(iv), shut: pack(shut) } };
  }
  const first = ['TURBO', 'MEGA', 'SNEAKY', 'COSMIC', 'FUZZY', 'LUCKY', 'DIZZY', 'MIGHTY', 'SPICY', 'SILENT', 'JUMPY', 'GOLDEN'], last = ['WAFFLE', 'PICKLE', 'ROCKET', 'NOODLE', 'PENGUIN', 'TACO', 'WIZARD', 'MUFFIN', 'COMET', 'BADGER', 'PEPPER', 'ROBOT'];
  const any = list => list[Math.floor(Math.random() * list.length)], random = () => any(first) + ' ' + any(last);
  return { longest, clean, owner, exact, open, prove, check, make, random, get safe() { return Boolean(globalThis.crypto?.subtle); } };
})();
