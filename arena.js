const arenas = {
  dojo: { name: 'Underground Dojo', sky: '#251a2b', wall: '#442939', trim: '#8b4556', accent: '#f0a85f', light: '#bc9274', dark: '#6f4a59', edge: '#44303e' },
  neon: { name: 'Neon Championship', sky: '#131831', wall: '#242954', trim: '#41448a', accent: '#63f0d7', light: '#84adb6', dark: '#465080', edge: '#28324d' },
  clock: { name: 'Clockwork Kingdom', sky: '#242522', wall: '#403d30', trim: '#786141', accent: '#ffce75', light: '#c1a06a', dark: '#606452', edge: '#3e4035' }
};

const sprites = {
  p: ['...oo...', '..ohlo..', '..olmo..', '...oo...', '..olmo..', '..omso..', '.oooooo.'],
  n: ['..o.o...', '..oohoo.', '.olhmmso', 'olhmsooo', 'ooooso..', '..omso..', '.oooooo.'],
  b: ['...oo...', '..ohho..', '.ohho.o.', '.oho.lo.', '.ollmmo.', '..omso..', '.oooooo.'],
  r: ['.o.o.o..', 'ohohoho.', 'olhllmo.', '.olhmo..', '.olhso..', '.omlso..', 'ooooooo.'],
  q: ['o..o..o.', 'oo.o.oo.', 'ohohoho.', '.ohlmo..', '.olhmo..', '..omso..', '.oooooo.'],
  k: ['..ohho..', 'oohhhhoo', 'oohhhhoo', '..ohho..', 'ohhllmmo', 'ohllmmso', 'oooooooo']
};
const palette = {
  w: { o: '#29213a', h: '#fff3c9', l: '#ffd681', m: '#d99956', s: '#99624b' },
  b: { o: '#211a32', h: '#d6f9ff', l: '#93d5ef', m: '#647dc2', s: '#483c79' }
};

function paintPiece(canvas, piece) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 24, 20);
  if (piece === '.') return;
  ctx.fillStyle = '#261c35a0';
  ctx.fillRect(3, 17, 18, 2);
  const colors = palette[Chess.color(piece)];
  sprites[piece.toLowerCase()].forEach((row, y) => [...row].forEach((pixel, x) => {
    if (pixel === '.') return;
    ctx.fillStyle = colors[pixel];
    ctx.fillRect(4 + x * 2, 1 + y * 2, 2, 2);
  }));
  ctx.fillStyle = colors.o;
  ctx.fillRect(4, 15, 15, 2);
  ctx.fillStyle = colors.m;
  ctx.fillRect(6, 15, 11, 1);
}

function paintArena(canvas, style, cheer = false) {
  const a = arenas[style];
  const ctx = canvas.getContext('2d');
  function block(color, x, y, w, h) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  block(a.sky, 0, 0, 400, 380);
  block(a.wall, 12, 39, 376, 85);
  for (let x = 24; x < 400; x += 44) {
    block(a.trim, x, 39, 3, 85);
    if (style === 'dojo') {
      block('#2a1c2b', x + 10, 44, 20, 53);
      for (let y = 48; y < 85; y += 8) block('#9d624e', x + 12, y, 16, 2);
      block(a.accent, x + 14, 54, 12, 19);
      block('#fff0a2', x + 17, 57, 2, 12);
    } else if (style === 'neon') {
      block('#523d84', x + 8, 58, 26, 27);
      block(a.accent, x + 10, 61, 22, 2);
      block('#ed6cc7', x + 10, 77, 7 + x % 12, 3);
    } else {
      const y = 60 + x % 13;
      block(a.trim, x + 8, y, 27, 17);
      block(a.trim, x + 13, y - 5, 17, 27);
      block(a.accent, x + 15, y + 2, 13, 13);
      block(a.sky, x + 18, y + 5, 7, 7);
    }
  }
  for (let y = 113; y < 380; y += 28) {
    block(a.trim, 0, y, 400, 2);
    for (let x = y % 40; x < 400; x += 40) block(a.wall, x, y + 2, 2, 26);
  }
  for (let i = 0; i < 23; i++) {
    const x = 7 + 17 * i;
    const y = 81 + i * 7 % 15;
    const shirt = [a.trim, a.accent, '#775475', '#456075'][i % 4];
    block('#211b2a', x - 2, y - 2, 12, 13);
    block(['#dfaa80','#af795a','#845343'][i % 3], x, y, 8, 8);
    block('#1c1825', x + 1, y + 3, 2, 1);
    block('#1c1825', x + 5, y + 3, 2, 1);
    block(shirt, x - 2, y + 8, 12, 9);
    if (cheer && i % 3 === 0) {
      block(shirt, x - 5, y + 1, 3, 9);
      block(shirt, x + 10, y + 1, 3, 9);
      block(a.accent, x + 10, y - 5, 2, 2);
    }
  }
  block(a.trim, 0, 116, 400, 4);
  block(a.sky, 0, 120, 400, 2);
}
