// Every player's own character. A character is a short code such as p0312045213: one digit for each part below.
// The code is all that is saved or sent online, so it is always checked with `valid` first.
// Add choices only at the end of a list (at most ten each), or saved characters change their looks.
const People = (() => {
  const parts = {
    hair: ['short', 'long', 'curly', 'bun', 'spikes', 'bob'],
    shade: ['#2a1a16', '#6b3a1e', '#d9a441', '#c4452f', '#5b6ee1', '#e07ac0', '#3fae86', '#dcd8e6'],
    skin: ['#f3c9a0', '#e0ac7c', '#c98d5e', '#a86a43', '#81502f', '#5f3a24'],
    hat: ['', 'cap', 'beanie', 'band', 'bucket'],
    hatColor: ['#e0392f', '#4a7bd8', '#2f8a52', '#ffb52e', '#8d54c9', '#2b2b38'],
    top: ['#e0392f', '#2f8a52', '#ffb52e', '#4a7bd8', '#8d54c9', '#f4f4f4', '#26c0c7', '#f07ab0'],
    style: ['tee', 'hoodie', 'stripes', 'jacket', 'star'],
    pants: ['#2a3550', '#5a4632', '#3b3f4c', '#8fb0c8', '#6b2f4a'],
    extra: ['', 'glasses', 'shades', 'scarf', 'freckles'],
    mouth: ['smile', 'grin', 'flat', 'tooth']
  };
  const keys = Object.keys(parts), ink = '#140d1a';
  const roll = () => 'p' + keys.map(key => { const size = parts[key].length; let n; do n = crypto.getRandomValues(new Uint8Array(1))[0]; while (n >= 256 - 256 % size); return n % size; }).join('');
  const valid = code => typeof code === 'string' && code.length === keys.length + 1 && /^p\d+$/.test(code) && keys.every((key, i) => Number(code[i + 1]) < parts[key].length);
  const read = code => Object.fromEntries(keys.map((key, i) => [key, parts[key][code[i + 1]]]));

  // Draws a character about 48 pixels tall, standing with its feet at (x, feet).
  function draw(c, code, x, feet, t = 0, happy = false) {
    const look = read(code), hop = happy ? Math.abs(Math.sin(t * 9)) * 7 : 0, bob = !happy && Math.sin(t * 2.6) > .3 ? 1 : 0;
    const put = (color, dx, dy, w, h) => { c.fillStyle = color; c.fillRect(Math.round(x + dx), Math.round(feet - hop + dy + (dy < -13 ? bob : 0)), w, h); };
    const lined = (color, dx, dy, w, h) => { put(ink, dx - 1, dy - 1, w + 2, h + 2); put(color, dx, dy, w, h); };
    if (look.hair === 'long') lined(look.shade, -9, -42, 18, 22);
    for (const dx of [-6, 1]) { lined(look.pants, dx, -14, 5, 12); put('#f4f4f4', dx - (dx < 0 ? 1 : 0), -4, 6, 3); }
    // Arms go up for a cheer.
    for (const dx of [-11, 8]) { const y = happy ? -40 : -28; lined(look.style === 'tee' || look.style === 'star' ? look.skin : look.top, dx, y, 3, 11); if (!happy) put(look.top, dx, y, 3, 4); put(look.skin, dx, happy ? y : -20, 3, 3); }
    lined(look.top, -8, -29, 16, 15); put('#ffffff44', -8, -29, 16, 2);
    if (look.style === 'stripes') for (const dy of [-25, -21, -17]) put(look.top === '#f4f4f4' ? '#4a7bd8' : '#ffffffaa', -8, dy, 16, 2);
    if (look.style === 'hoodie') { put('#00000040', -5, -20, 10, 4); for (const dx of [-3, 2]) put(look.top === '#f4f4f4' ? '#8a8a98' : '#ffffff', dx, -28, 1, 5); }
    if (look.style === 'jacket') { put(look.top === '#f4f4f4' ? '#4a7bd8' : '#f4f4f4', -3, -29, 6, 15); for (const dx of [-3, 2]) put('#00000055', dx, -29, 1, 15); }
    if (look.style === 'star') { const color = look.top === '#ffb52e' || look.top === '#f4f4f4' ? '#e0392f' : '#ffe45e'; put(color, -1, -26, 2, 10); put(color, -5, -22, 10, 2); put(color, -3, -24, 6, 6); }
    lined(look.skin, -8, -45, 16, 15); put('#ffffff30', -8, -45, 4, 3);
    if (look.hair === 'curly') for (const [dx, dy] of [[-10, -47], [-6, -50], [-1, -51], [4, -50], [7, -47], [-11, -43], [8, -43]]) lined(look.shade, dx, dy, 4, 5);
    if (look.hair === 'bun' && !look.hat) lined(look.shade, -3, -54, 6, 5);
    if (look.hair === 'spikes' && !look.hat) for (const dx of [-8, -4, 0, 4]) lined(look.shade, dx, -51, 3, 5);
    put(ink, -10, -49, 20, 1); put(look.shade, -9, -48, 18, 6); for (const dx of [-9, 6]) put(look.shade, dx, -43, 3, look.hair === 'bob' ? 12 : 4);
    const shut = (t + x) % 3 < .13; for (const dx of [-4, 3]) { put('#1d1526', dx, shut ? -37 : -39, 2, shut ? 1 : 4); if (!shut) put('#ffffff', dx, -39, 1, 1); }
    for (const dx of [-7, 5]) put('#e8806a66', dx, -35, 2, 2);
    if (happy || look.mouth === 'grin') { put('#7a1f2d', -3, -34, 6, 3); put('#ffffff', -2, -34, 4, 1); }
    else if (look.mouth === 'flat') put('#7a1f2d', -2, -33, 5, 1);
    else { put('#7a1f2d', -2, -33, 5, 1); put('#7a1f2d', -3, -34, 1, 1); put('#7a1f2d', 3, -34, 1, 1); if (look.mouth === 'tooth') put('#ffffff', 0, -33, 2, 2); }
    if (look.extra === 'freckles') for (const [dx, dy] of [[-6, -36], [-4, -35], [4, -35], [6, -36]]) put('#8a4a2c', dx, dy, 1, 1);
    if (look.extra === 'glasses') { for (const dx of [-6, 1]) { put(ink, dx, -41, 6, 1); put(ink, dx, -35, 6, 1); put(ink, dx, -41, 1, 7); put(ink, dx + 5, -41, 1, 7); } }
    if (look.extra === 'shades') { put(ink, -7, -40, 15, 2); for (const dx of [-6, 2]) { put(ink, dx, -40, 6, 5); put('#6fd8ff', dx + 1, -39, 2, 1); } }
    if (look.extra === 'scarf') { lined('#e0392f', -8, -31, 16, 3); put('#b32a22', 4, -28, 3, 8); }
    const hat = look.hatColor;
    if (look.hat === 'cap') { lined(hat, -9, -51, 18, 6); put(ink, 4, -47, 11, 4); put(hat, 4, -46, 10, 2); put('#00000040', -9, -46, 23, 1); }
    if (look.hat === 'beanie') { lined(hat, -9, -52, 18, 7); put('#f4f4f4', -9, -47, 18, 2); put('#f4f4f4', -2, -55, 4, 3); }
    if (look.hat === 'band') { put(hat, -9, -46, 18, 3); put(hat, 9, -45, 3, 2); put(hat, 10, -43, 2, 4); }
    if (look.hat === 'bucket') { lined(hat, -7, -53, 14, 6); lined(hat, -11, -47, 22, 3); put('#00000040', -7, -48, 14, 1); }
  }
  return { roll, valid, draw, count: keys.reduce((n, key) => n * parts[key].length, 1) };
})();
