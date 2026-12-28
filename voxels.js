// Every 3D object in the game is built here from code. There are no model or image files.
// Vertices are 12 numbers: position, normal, color, then ambient shade, glow and material.
// Material 0 uses the vertex color. Materials 1 to 4 use the owner's body, trim, gem and dark colors.
const voxelUnit = .057;

function hexColor(hex) { return [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2); }
function grain(x, y, z) { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); }

const cubeFaces = [
  [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]
];

class MeshMaker {
  constructor() { this.points = []; this.index = []; }
  quad(corners, normal, color, shades, glow, material) {
    const first = this.points.length / 12;
    corners.forEach((corner, i) => this.points.push(...corner, ...normal, ...color, shades[i], glow, material));
    // Split along the brighter diagonal so corner shading stays smooth.
    if (shades[0] + shades[2] >= shades[1] + shades[3]) this.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    else this.index.push(first + 1, first + 2, first + 3, first + 1, first + 3, first);
  }
  // A block centered on x and z, standing on y.
  box(x, y, z, w, h, d, color, glow = 0, spin = 0) {
    const rgb = typeof color === 'string' ? hexColor(color) : color;
    const cos = Math.cos(spin), sin = Math.sin(spin);
    const turn = ([a, b, c]) => [a * cos + c * sin, b, -a * sin + c * cos];
    for (const [n, u, v] of cubeFaces) {
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
        const p = [0, 1, 2].map(i => (n[i] + u[i] * a + v[i] * b) / 2);
        const [px, py, pz] = turn([p[0] * w, p[1] * h, p[2] * d]);
        return [x + px, y + h / 2 + py, z + pz];
      });
      const low = n[1] ? [1, 1, 1, 1] : corners.map(corner => corner[1] < y + h / 2 ? .72 : 1);
      this.quad(corners, turn(n), rgb, low, glow, 0);
    }
    return this;
  }
  // Cells are [x, y, z] → { shade, material, glow, color }. Hidden faces are dropped.
  cells(map, unit, [cx, cy, cz]) {
    const solid = (x, y, z) => map.has(x + ',' + y + ',' + z);
    for (const [name, cell] of map) {
      const [x, y, z] = name.split(',').map(Number);
      for (const [n, u, v] of cubeFaces) {
        const [nx, ny, nz] = [x + n[0], y + n[1], z + n[2]];
        if (solid(nx, ny, nz)) continue;
        const shades = [], corners = [];
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const one = solid(nx + u[0] * a, ny + u[1] * a, nz + u[2] * a), two = solid(nx + v[0] * b, ny + v[1] * b, nz + v[2] * b);
          const both = solid(nx + u[0] * a + v[0] * b, ny + u[1] * a + v[1] * b, nz + u[2] * a + v[2] * b);
          shades.push([1, .8, .64, .5][one && two ? 3 : one + two + both]);
          corners.push([0, 1, 2].map(i => ([x, y, z][i] + .5 + (n[i] + u[i] * a + v[i] * b) / 2 - [cx, cy, cz][i]) * unit));
        }
        this.quad(corners, n, cell.color || [cell.shade, cell.shade, cell.shade], shades, cell.glow || 0, cell.color ? 0 : cell.material);
      }
    }
    return this;
  }
  done() { return { points: new Float32Array(this.points), index: new Uint32Array(this.index) }; }
}

// Each piece is its classic chess symbol, drawn as rows of pixels: o body, m trim, g gem, d dark.
// The same drawing makes the 3D piece, the flat board and the pictures in the guide.
const pieceArt = (() => {
  const mirror = rows => rows.map(row => row + [...row].reverse().join('').slice(1));
  const art = {
    p: mirror(['......oo', '.....ooo', '....oooo', '....oooo', '.....ooo', '....mmmm', '......oo', '.....ooo', '.....ooo', '....oooo', '...mmmmm', '..oooooo']),
    r: mirror(['..oo.ooo', '..oo.ooo', '..oooooo', '..mmmmmm', '....oooo', '....oooo', '....oood', '....oood', '....oooo', '....oooo', '...mmmmm', '..oooooo', '.ooooooo']),
    b: mirror(['.......g', '......gg', '.......g', '......oo', '.....ooo', '....oooo', '...ooooo', '...ooooo', '...ooooo', '....oooo', '.....ooo', '...mmmmm', '......oo', '.....ooo', '....oooo', '...mmmmm', '..oooooo']),
    q: mirror(['......gg', '...gg.gg', 'gg.gg..o', 'gg.o...o', '.o.oo.oo', '.oooo.oo', '.ooooooo', '..oooooo', '..oooooo', '..mmmmmm', '....oooo', '....oooo', '....oooo', '...ooooo', '...mmmmm', '..oooooo', '.ooooooo']),
    k: mirror(['......gg', '......gg', '....gggg', '....gggg', '......gg', '......gg', '.ooo..oo', 'oooooooo', 'oooooooo', 'oooooooo', '.ooooooo', '..oooooo', '..mmmmmm', '....oooo', '....oooo', '...ooooo', '...mmmmm', '..oooooo', '.ooooooo']),
    n: ['......o.o......', '.....oooo......', '....oooooom....', '...ooooooomm...', '..oogooooomm...', '.oooooooooomm..', 'oooooooooooomm.', 'doo.doooooooom.', 'oo..oooooooomm.', '...ooooooooom..', '..ooooooooooo..', '..oooooooooo...', '...ooooooooo...', '...mmmmmmmmm...', '..ooooooooooo..', '.ooooooooooooo.']
  };
  // The bishop's mitre has a slanted cut.
  for (const [row, col] of [[4, 9], [5, 9], [5, 8], [6, 8], [6, 7], [7, 7]]) art.b[row] = art.b[row].slice(0, col) + 'd' + art.b[row].slice(col + 1);
  return art;
})();
const artAt = (kind, row, col) => { const mark = pieceArt[kind][row]?.[col]; return mark && mark !== '.' ? mark : ''; };
// A dark line surrounds every shape so it stands out on any square.
const artEdge = (kind, row, col) => !artAt(kind, row, col) && [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([r, c]) => artAt(kind, row + r, col + c));

function pieceCells(kind) {
  const map = new Map(), rows = pieceArt[kind].length, materials = { o: 1, m: 2, g: 3, d: 4 };
  for (let row = -1; row <= rows; row++) for (let col = -1; col <= 15; col++) {
    const mark = artAt(kind, row, col), edge = artEdge(kind, row, col);
    if (!mark && !edge) continue;
    const material = edge ? 4 : materials[mark], deep = edge ? 1 : 2;
    // Light from the upper left, like a sprite.
    const bevel = mark && !artAt(kind, row, col - 1) || mark && !artAt(kind, row - 1, col) ? 1.22 : mark && !artAt(kind, row, col + 1) ? .72 : 1;
    for (let z = 6 - deep; z <= 6 + deep; z++) map.set((col - 1) + ',' + (rows - row) + ',' + z, { material, glow: material === 3 ? .3 : 0, shade: edge ? .2 : (.95 + grain(col, row, z) * .08) * bevel });
  }
  return map;
}

// The same drawing as a flat sprite, 17 by 22 pixels.
function paintIcon(canvas, piece) {
  canvas.width = 17; canvas.height = 22;
  if (piece === '.') return;
  const ctx = canvas.getContext('2d'), kind = piece.toLowerCase(), colors = palette[piece === kind ? 'b' : 'w'], rows = pieceArt[kind].length;
  for (let row = -1; row <= rows; row++) for (let col = -1; col <= 15; col++) {
    const mark = artAt(kind, row, col);
    if (!mark && !artEdge(kind, row, col)) continue;
    ctx.fillStyle = !mark || mark === 'd' ? colors.o : mark === 'g' || !artAt(kind, row, col - 1) ? colors.h : mark === 'm' || !artAt(kind, row, col + 1) ? colors.m : colors.l;
    ctx.fillRect(col + 1, row + 21 - rows, 1, 1);
  }
}

const pieceVoxels = {};
function pieceMesh(kind) {
  const map = pieceCells(kind);
  // Surface cells become the debris when this piece is captured.
  pieceVoxels[kind] = [...map].filter(([name]) => {
    const [x, y, z] = name.split(',').map(Number);
    return cubeFaces.some(([n]) => !map.has([x + n[0], y + n[1], z + n[2]].join()));
  }).map(([name, cell]) => { const [x, y, z] = name.split(',').map(Number); return [(x - 6) * voxelUnit, (y + .5) * voxelUnit, (z - 6) * voxelUnit, cell.material]; });
  return new MeshMaker().cells(map, voxelUnit, [6.5, 0, 6.5]).done();
}

function gearMesh(teeth, color, trim) {
  const map = new Map(), body = hexColor(color), edge = hexColor(trim), size = 12;
  for (let x = -size - 2; x <= size + 2; x++) for (let y = -size - 2; y <= size + 2; y++) {
    const r = Math.hypot(x, y), angle = Math.atan2(y, x), tooth = Math.cos(angle * teeth) > 0;
    if (r > (tooth ? size + 1.6 : size - .8) || r < 2.6) continue;
    if (r > 5 && r < 8.6 && Math.cos(angle * 5) > -.35) continue;
    for (let z = 0; z < 3; z++) {
      const rim = r < 4 || r > 9;
      if (!rim && z !== 1) continue;
      map.set(x + ',' + y + ',' + z, { color: (rim && r < 10 ? edge : body).map(c => c * (.85 + grain(x, y, z) * .3)) });
    }
  }
  return new MeshMaker().cells(map, 1 / 12, [.5, .5, 1.5]).done();
}

const stageLooks = {
  dojo: { sky: '#1b0f1e', fog: '#2b1524', sun: '#ffd2a0', ambient: '#6b4a66', ground: '#4a2430', rim: '#ff9a4d', frame: '#33202a', light: '#c99a72', dark: '#7a4450', glow: '#ffb45e', bloom: .85 },
  neon: { sky: '#070a1f', fog: '#10123a', sun: '#b9c8ff', ambient: '#46509c', ground: '#1c1650', rim: '#4ffbe0', frame: '#10132e', light: '#a9b4d6', dark: '#54307c', glow: '#4ffbe0', bloom: 1.15 },
  clock: { sky: '#15150f', fog: '#2a2414', sun: '#ffe3ae', ambient: '#6a6148', ground: '#4a3a1c', rim: '#ffc861', frame: '#2c2415', light: '#cfab6e', dark: '#5f6146', glow: '#ffce75', bloom: .85 },
  void: { sky: '#08040f', fog: '#170722', sun: '#e9c9ff', ambient: '#4c3568', ground: '#3a0d3f', rim: '#ff4d8d', frame: '#160a20', light: '#a487b8', dark: '#43254f', glow: '#ff4d8d', bloom: 1.2 }
};
const crowdShirts = {
  dojo: ['#d8583f', '#e8a04c', '#7d4a78', '#4c6d8c'], neon: ['#4ffbe0', '#ed6cc7', '#6a78ff', '#2d9cdb'],
  clock: ['#c98a3c', '#7f8a58', '#a24f34', '#4f6a72'], void: ['#8c4dff', '#ff4d8d', '#3b2a5c', '#5a5a7a']
};

function stageMesh(name) {
  const m = new MeshMaker(), look = stageLooks[name];
  const both = place => { place(1); place(-1); };
  // The raised ring under the board, shared by every arena.
  m.box(0, -.42, 0, 9.24, .41, 9.24, look.frame);
  m.box(0, -.72, 0, 10.4, .3, 10.4, look.frame);
  m.box(0, -.7, 0, 10.44, .06, 10.44, look.glow, .8);
  m.box(0, -1.5, 0, 12, .8, 12, look.frame);
  // Bleachers on all four sides.
  const bench = { dojo: '#4d2c33', neon: '#1a1f4b', clock: '#4b3c22', void: '#23122f' }[name];
  for (let row = 0; row < 3; row++) {
    const out = 7.6 + row * 1.35, height = .5 + row * .62;
    both(s => { m.box(s * out, -1.5, 0, 1.35, height, 15, bench); m.box(0, -1.5, s * out, 13.5, height, 1.35, bench); });
    both(s => { m.box(s * (out - .66), -1.5 + height - .08, 0, .05, .08, 15, look.glow, row ? .15 : .5); });
  }
  if (name === 'dojo') {
    m.box(0, -1.7, 0, 60, .2, 60, '#3a1f27');
    for (let i = -14; i <= 14; i++) m.box(i * 2, -1.5, 0, .05, .01, 60, '#1d0e14');
    both(s => {
      // Torii gates behind each player.
      for (const x of [-4.6, 4.6]) { m.box(x, -1.5, s * 14.5, .8, 8.4, .8, '#c3382c'); m.box(x, -1.5, s * 14.5, 1.1, .7, 1.1, '#221319'); }
      m.box(0, 6.6, s * 14.5, 12.4, .7, 1, '#c3382c'); m.box(0, 7.3, s * 14.5, 13.8, .5, 1.3, '#241318'); m.box(0, 5.1, s * 14.5, 10.4, .5, .6, '#a32c25');
      m.box(0, 5.5, s * 14.5, .9, 1.1, .5, '#e2a94f', .25);
      for (let i = -5; i <= 5; i++) {
        // Shoji screens glow around the room.
        for (const [x, z, w, d] of [[i * 3.7, s * 20, 3.3, .2], [s * 20, i * 3.7, .2, 3.3]]) {
          m.box(x, -1.5, z, w, 7.6, d, '#e9a765', .3);
          for (let h = 0; h < 5; h++) m.box(x, -1.5 + h * 1.9, z - Math.sign(z) * .1 * (w > d), w + .1, .14, d + .1, '#2a1419');
          for (const k of [-1, 0, 1]) m.box(x + (w > d ? k * 1.6 : 0), -1.5, z + (w > d ? 0 : k * 1.6), .14 + (w > d ? 0 : .2), 7.6, .14 + (w > d ? .2 : 0), '#2a1419');
        }
      }
      for (const z of [-12, 0, 12]) { m.box(s * 13.4, -1.5, z, .9, 11, .9, '#4a2529'); m.box(s * 13.4, -1.5, z, 1.3, .6, 1.3, '#231217'); }
      // Taiko drums in the corners.
      both(t => { m.box(s * 11, -1.5, t * 11.5, 2.4, 2.6, 2.4, '#8e2f27'); m.box(s * 11, 1.1, t * 11.5, 2.2, .16, 2.2, '#efd9b4'); m.box(s * 11, .5, t * 11.5, 2.5, .2, 2.5, '#e2a94f'); });
    });
  } else if (name === 'neon') {
    m.box(0, -1.7, 0, 90, .2, 90, '#070920');
    for (let i = -20; i <= 20; i++) { m.box(i * 2, -1.49, 0, .06, .01, 80, '#8d3bff', .7); m.box(0, -1.485, i * 2, 80, .01, .06, '#1fb6ff', .7); }
    for (let i = 0; i < 64; i++) {
      const angle = i / 64 * Math.PI * 2 + grain(i, 1, 2) * .05, far = 20 + grain(i, 3, 1) * 13, tall = 4 + grain(i, 7, 7) * 15, wide = 1.8 + grain(i, 2, 9) * 1.8;
      const x = Math.cos(angle) * far, z = Math.sin(angle) * far, tint = ['#4ffbe0', '#ed6cc7', '#7a6bff', '#ffd95a'][i % 4];
      m.box(x, -1.5, z, wide, tall, wide, '#11143a', 0, angle);
      m.box(x, tall - 1.5, z, wide + .1, .12, wide + .1, tint, 1, angle);
      for (let y = 0; y < tall - 1; y += .9) if (grain(i, y, 4) > .35) m.box(x - Math.cos(angle) * wide * .5, y - 1, z - Math.sin(angle) * wide * .5, .1, .32, wide * (.25 + grain(i, y, 8) * .6), tint, .75, -angle);
    }
    both(s => {
      // Arch of light behind each player.
      for (const x of [-6, 6]) { m.box(x, -1.5, s * 14, .5, 8, .5, '#1a1f55'); m.box(x, -1.5, s * 13.7, .16, 8, .1, '#ed6cc7', 1); m.box(x, -1.5, s * 14.3, .16, 8, .1, '#ed6cc7', 1); }
      m.box(0, 6.4, s * 14, 12.5, .5, .5, '#1a1f55'); m.box(0, 6.3, s * 14, 12, .14, .7, '#4ffbe0', 1); m.box(0, 7, s * 14, 12, .14, .7, '#4ffbe0', 1);
      for (const z of [-10, 10]) { m.box(s * 12.6, -1.5, z, 1, 6, 1, '#141845'); for (let y = 0; y < 5; y++) m.box(s * 12.6, -.8 + y * 1.1, z, 1.08, .18, 1.08, y % 2 ? '#ed6cc7' : '#4ffbe0', 1); }
    });
  } else if (name === 'clock') {
    m.box(0, -1.7, 0, 70, .2, 70, '#29251a');
    for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) if ((i + j) % 2) m.box(i * 3, -1.5, j * 3, 2.9, .03, 2.9, '#373223');
    both(s => {
      m.box(0, -1.5, s * 21, 46, 15, .6, '#3b3220'); m.box(s * 21, -1.5, 0, .6, 15, 46, '#3b3220');
      for (let i = -5; i <= 5; i++) {
        m.box(i * 4, -1.5, s * 20.5, .7, 15, .7, '#6e542b'); m.box(s * 20.5, -1.5, i * 4, .7, 15, .7, '#6e542b');
        m.box(i * 4 + 2, 2, s * 20.6, 1.4, 3.4, .3, '#ffb652', .55); m.box(s * 20.6, 2, i * 4 + 2, .3, 3.4, 1.4, '#ffb652', .55);
      }
      for (const h of [1, 7, 11]) { m.box(0, h, s * 20.3, 46, .5, .5, '#96702f'); m.box(s * 20.3, h, 0, .5, .5, 46, '#96702f'); }
      both(t => {
        // Boilers.
        m.box(s * 12.4, -1.5, t * 12, 2.6, 4.4, 2.6, '#7c4a26'); m.box(s * 12.4, 2.9, t * 12, 1.8, .8, 1.8, '#a2683a'); m.box(s * 12.4, 3.7, t * 12, .6, 6, .6, '#6e542b');
        for (const y of [-.4, 1.8]) m.box(s * 12.4, y, t * 12, 2.8, .24, 2.8, '#d9a54a');
        m.box(s * 12.4 - s * 1.3, .4, t * 12, .14, .9, 1.1, '#ff7a2e', 1);
      });
    });
  } else {
    // The House floats in the dark inside a giant arcade cabinet.
    for (let i = 0; i < 70; i++) {
      const angle = grain(i, 1, 1) * 6.283, far = 15 + grain(i, 2, 5) * 22, size = .5 + grain(i, 9, 1) * 2.4;
      m.box(Math.cos(angle) * far, -9 + grain(i, 4, 4) * 20, Math.sin(angle) * far, size, size * (1 + grain(i, 8, 2) * 2), size, i % 5 ? '#24123a' : '#3b1a4f', 0, angle * 3);
    }
    for (let i = 0; i < 40; i++) m.box(Math.cos(i / 40 * 6.283) * 13.5, -1.7, Math.sin(i / 40 * 6.283) * 13.5, .5, .1, 1.4, i % 2 ? '#ff4d8d' : '#8c4dff', 1, -i / 40 * 6.283);
    both(s => {
      m.box(0, -3, s * 18, 15, 15, 1.4, '#1b0d2a'); both(x => m.box(x * 7.9, -3, s * 17, .9, 16, 4, '#5b1a63'));
      m.box(0, 12, s * 17, 16.7, 3.2, 4, '#5b1a63'); m.box(0, 12.6, s * (17 - 2.1), 14, 2, .1, '#ffce5a', .9);
      m.box(0, 1.2, s * 17.2, 13.4, 9.8, .1, '#0c0518'); m.box(0, .9, s * 17.1, 14, .22, .3, '#ff4d8d', 1); m.box(0, 11, s * 17.1, 14, .22, .3, '#ff4d8d', 1);
      both(x => { m.box(x * 6.95, .9, s * 17.1, .22, 10.3, .3, '#ff4d8d', 1); });
    });
  }
  return m.done();
}
if (typeof module !== 'undefined') module.exports = { pieceCells, pieceMesh, stageMesh, gearMesh, pieceVoxels };
