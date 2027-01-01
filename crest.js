// The crest at the top of index.html, also shown in the browser's console.
const Crest = (() => {
  const mark = 'q0dj86', size = 8, salt = '7xFjpiPabQeUzdRDu5rdIQ==', iv = 'tyQNOe27Bq1QdzUv', shut = 'NShhokp7Z6sqHaF3c9/F6bhVBucme3VNh9OH1sW2X0e0dCHA1vOtiUuUGngSTk/NZLzwK51GFzEI5IT4Gaa6gGsks/o3WbtW4Aepi9Ki1WGoy7OdkBzwJvA/czo5C/8mIoahrXokXGFmjJJvCClHKklUvKYHCOxY1LkjVMsCGnyy8PEjy+JgwNf68RYiTo/cuEta3mZznvgqyIwfJ8T6R7s4XC3JXyjlWdyWotWqrknAEdW46ScrjsWhrW4HHetdLZ63/BCeWJv0ZwnmLpGy0BEBurj8t/CRJJzT9JLf338BBY6GVHzytX7pQSTr4eN00QmTWdfwgxfiHXtDF6wf6DXVV2ZlIAC7/86eXq8RsMOWBntOGUlp6rzy5AvGzC1E69JyxLN7H9/tpjkb51wbS8wQBGwLX/iJMDrJxPzpg4nNiolFhTysuH3NfgJioVpsU9vtFba0OukSL/4Va8CLU3LBpCUDaeP0GJdg7aH4xIfE/Y9in5PahidhORkKXTqsPYYPFWOCIEKeVlZI4QnJNq012yKhEk3bn45hp/XnqMNb2lO4fmcdia89ONdgH0Pv3EjpOd0/8l5UYNlWxFjaRBOom2tQLa92/rLLEGSfyjN5C6MvbJFsvlgrIT4q69eEcYjlMPHJTEzMI0lzvxo03DJDb5xSBSvdUmfcGrEM7z13I3/Rv35xFH4z3KzCqLtKQhMgO1xYN+n7fP0mDi9Zz7foCEoMlIPw04Hr9JGNciFHdLi8s7c4ynxlwzDf+J0q8//p9r5Rr5jwqGkU7Q4spcB0sC1wlRB4hgLjNDcGP62DOa1zD/W/Kcm7TQu9urJQoO8Zm9Q8ZeeYtaHL7sYP';
  const unpack = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
  const sum = text => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(36); };
  let typed = '', busy = false;
  async function open(words) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(words), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: unpack(salt), iterations: 300000 }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unpack(iv) }, key, unpack(shut))));
  }
  function show(note) {
    const box = document.createElement('dialog'), add = (tag, more) => { const e = Object.assign(document.createElement(tag), more); box.append(e); return e; };
    box.id = 'crest'; box.setAttribute('aria-labelledby', 'crest-title'); add('h2', { id: 'crest-title', textContent: note.title });
    if (!progress.prizes.crest) { progress.prizes.crest = 1; giveItem(note.item); Coins.pay(note.coins); add('p', { textContent: note.prize }); } else add('p', { textContent: note.again });
    for (const textContent of note.text) add('p', { textContent });
    add('p', { className: 'mail', textContent: note.mail });
    add('a', { className: 'big hot', href: `mailto:${note.mail}?subject=${encodeURIComponent(note.subject)}`, textContent: note.write });
    add('button', { type: 'button', className: 'big slim', textContent: 'Close' }).addEventListener('click', () => box.close());
    box.addEventListener('close', () => box.remove()); document.body.append(box); box.showModal(); Sound.play('unlock');
  }
  addEventListener('keydown', async event => {
    if (document.body.dataset.screen !== 'title' || document.querySelector('dialog[open]') || event.ctrlKey || event.altKey || event.metaKey) { typed = ''; return; }
    if (!/^[a-z]$/i.test(event.key)) return;
    typed = (typed + event.key.toUpperCase()).slice(-size); if (busy || sum(typed) !== mark) return;
    busy = true; try { show(await open(typed)); } catch { /* Not the words. */ } busy = false; typed = '';
  });
  for (const node of document.childNodes) if (node.nodeType === 8) console.log(node.data);
  return { sum };
})();
