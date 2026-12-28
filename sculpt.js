// The Deluxe 3D pieces. Bodies are turned on a lathe from a side profile, and the knight's head is
// modeled from blended round shapes. Vertices use the same 12 numbers as voxels.js.
const Sculpt = (() => {
  const BODY = 1, TRIM = 2, GEM = 3, DARK = 4;
  const heights = { p: .84, r: .9, n: 1.06, b: 1.12, q: 1.14, k: 1.36 };

  function vertex(mesh, x, y, z, nx, ny, nz, material, shade = 1) {
    const l = Math.hypot(nx, ny, nz) || 1;
    mesh.points.push(x, y, z, nx / l, ny / l, nz / l, 1, 1, 1, shade, material === GEM ? .22 : 0, material);
    return mesh.points.length / 12 - 1;
  }
  // Smooth curve through the profile points of one run.
  function curve(run, steps) {
    if (run.length < 3) return run;
    const list = [];
    for (let i = 0; i < run.length - 1; i++) {
      const [a, b, c, d] = [run[i - 1] || run[i], run[i], run[i + 1], run[i + 2] || run[i + 1]];
      for (let k = 0; k < steps; k++) { const t = k / steps, spot = [0, 1].map(n => .5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t)); list.push([Math.max(0, spot[0]), spot[1]]); }
    }
    return [...list, run.at(-1)];
  }
  // Runs are [material, [radius, height], ...]. Each run is smooth, with a crisp edge between runs.
  function lathe(mesh, runs, { cx = 0, cz = 0, sides = 44, steps = 5, alter } = {}) {
    for (const [material, ...run] of runs) {
      const line = curve(run, steps);
      let before = 0;
      line.forEach(([radius, height], i) => {
        const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], start = mesh.points.length / 12;
        for (let j = 0; j <= sides; j++) {
          const angle = j / sides * Math.PI * 2, c = Math.cos(angle), s = Math.sin(angle), [r, kind] = alter ? alter(radius, height, c, s, material) : [radius, material];
          vertex(mesh, cx + c * r, height, cz + s * r, c * dy, -dr, s * dy, kind, .72 + Math.min(.28, height * .7));
        }
        if (i) for (let j = 0; j < sides; j++) mesh.index.push(before + j, start + j, start + j + 1, before + j, start + j + 1, before + j + 1);
        before = start;
      });
    }
  }
  function ball(mesh, x, y, z, radius, material, sides = 16) { lathe(mesh, [[material, ...Array.from({ length: 9 }, (_, i) => { const a = (i / 8 - .5) * Math.PI; return [Math.cos(a) * radius, y + Math.sin(a) * radius]; })]], { cx: x, cz: z, sides, steps: 1 }); }
  function face(mesh, corners, material) {
    const [a, b, c] = corners, u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const [p, q, r, s] = corners.map(corner => vertex(mesh, ...corner, ...n, material));
    mesh.index.push(p, q, r, p, r, s);
  }
  // A block with cut corners, so its edges catch the light.
  function block(mesh, x, y, z, w, h, d, material, cut = .018) {
    const size = [w / 2, h / 2, d / 2], at = [x, y, z];
    for (let axis = 0; axis < 3; axis++) for (const way of [1, -1]) {
      const u = (axis + 1) % 3, v = (axis + 2) % 3, spot = (a, b, out) => { const p = [0, 0, 0]; p[axis] = way * (size[axis] - (out ? cut : 0)); p[u] = a * (size[u] - (out === 1 ? 0 : cut)); p[v] = b * (size[v] - (out === 2 ? 0 : cut)); return p.map((value, i) => value + at[i]); };
      const quad = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => spot(a, b, 0));
      face(mesh, way > 0 ? quad : quad.reverse(), material);
      for (const side of [1, -1]) {
        if (axis > u) continue;
        const edge = [spot(side, -1, 0), spot(side, 1, 0), spot(side, 1, 1), spot(side, -1, 1)];
        face(mesh, way * side > 0 ? edge.reverse() : edge, material);
      }
    }
  }
  // Part of a ring, for the rook's battlements.
  function arc(mesh, inner, outer, low, high, from, to, material) {
    const steps = 5, at = (r, k, y) => { const a = from + (to - from) * k / steps; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
    for (let i = 0; i < steps; i++) {
      face(mesh, [at(outer, i, low), at(outer, i, high), at(outer, i + 1, high), at(outer, i + 1, low)], material);
      face(mesh, [at(inner, i + 1, low), at(inner, i + 1, high), at(inner, i, high), at(inner, i, low)], material);
      face(mesh, [at(inner, i, high), at(inner, i + 1, high), at(outer, i + 1, high), at(outer, i, high)], TRIM);
    }
    face(mesh, [at(inner, 0, low), at(inner, 0, high), at(outer, 0, high), at(outer, 0, low)], material);
    face(mesh, [at(outer, steps, low), at(outer, steps, high), at(inner, steps, high), at(inner, steps, low)], material);
  }
  const foot = w => [[DARK, [w, 0], [w, .045]], [BODY, [w, .045], [w * 1.01, .08], [w * .93, .125]], [TRIM, [w * .93, .125], [w * .97, .15], [w * .88, .18]]];

  // The horse is a blend of rounded limbs, meshed by walking a grid and smoothing the surface it crosses.
  function horse(mesh) {
    const limbs = [[[.05, .2, 0], [.08, .62, 0], .2, .15], [[-.05, .3, 0], [-.03, .42, 0], .16, .12], [[.06, .6, 0], [.0, .83, 0], .15, .125], [[.0, .84, 0], [-.2, .69, 0], .125, .085], [[-.2, .69, 0], [-.255, .645, 0], .085, .075], [[-.02, .74, 0], [-.05, .7, 0], .125, .11],
      [[.045, .9, .062], [.06, 1.03, .075], .042, .01], [[.045, .9, -.062], [.06, 1.03, -.075], .042, .01]];
    const distance = (x, y, z) => {
      let total = 9;
      for (const [a, b, ra, rb] of limbs) {
        const d = b.map((v, i) => v - a[i]), p = [x - a[0], y - a[1], z * 1.12 - a[2]], k = Math.max(0, Math.min(1, (p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)));
        const near = Math.hypot(p[0] - d[0] * k, p[1] - d[1] * k, p[2] - d[2] * k) - (ra + (rb - ra) * k), blend = ra < .05 ? .02 : .05, h = Math.max(0, blend - Math.abs(total - near)) / blend;
        total = Math.min(total, near) - h * h * blend * .25;
      }
      return Math.max(total, .16 - y);
    };
    const unit = .024, low = [-.38, .13, -.27], count = [30, 40, 23], id = (i, j, k) => i + count[0] * (j + count[1] * k), field = new Float32Array(count[0] * count[1] * count[2]), found = new Map();
    for (let k = 0; k < count[2]; k++) for (let j = 0; j < count[1]; j++) for (let i = 0; i < count[0]; i++) field[id(i, j, k)] = distance(low[0] + i * unit, low[1] + j * unit, low[2] + k * unit);
    for (let k = 0; k < count[2] - 1; k++) for (let j = 0; j < count[1] - 1; j++) for (let i = 0; i < count[0] - 1; i++) {
      const sum = [0, 0, 0];
      let crossings = 0;
      for (let corner = 0; corner < 8; corner++) for (let axis = 0; axis < 3; axis++) {
        if (corner >> axis & 1) continue;
        const a = [corner & 1, corner >> 1 & 1, corner >> 2 & 1], b = [...a]; b[axis] = 1;
        const va = field[id(i + a[0], j + a[1], k + a[2])], vb = field[id(i + b[0], j + b[1], k + b[2])];
        if (va < 0 === vb < 0) continue;
        const t = va / (va - vb); crossings++;
        for (let n = 0; n < 3; n++) sum[n] += a[n] + (b[n] - a[n]) * t;
      }
      if (!crossings) continue;
      const [x, y, z] = [i, j, k].map((cell, n) => low[n] + (cell + sum[n] / crossings) * unit), e = .006;
      found.set(id(i, j, k), vertex(mesh, x, y, z, distance(x + e, y, z) - distance(x - e, y, z), distance(x, y + e, z) - distance(x, y - e, z), distance(x, y, z + e) - distance(x, y, z - e), BODY, .72 + Math.min(.28, y * .5)));
    }
    for (let k = 1; k < count[2] - 1; k++) for (let j = 1; j < count[1] - 1; j++) for (let i = 1; i < count[0] - 1; i++) for (let axis = 0; axis < 3; axis++) {
      const step = [[1, 0, 0], [0, 1, 0], [0, 0, 1]][axis], inside = field[id(i, j, k)] < 0;
      if (inside === field[id(i + step[0], j + step[1], k + step[2])] < 0) continue;
      const u = [[0, 1, 0], [0, 0, 1], [1, 0, 0]][axis], v = [[0, 0, 1], [1, 0, 0], [0, 1, 0]][axis];
      const ring = [[1, 1], [0, 1], [0, 0], [1, 0]].map(([a, b]) => found.get(id(i - u[0] * a - v[0] * b, j - u[1] * a - v[1] * b, k - u[2] * a - v[2] * b)));
      if (ring.includes(undefined)) continue;
      if (!inside) ring.reverse();
      mesh.index.push(ring[0], ring[1], ring[2], ring[0], ring[2], ring[3]);
    }
    // Mane, eyes, nostrils and a bridle.
    for (const [x, y, r] of [[.235, .36, .055], [.245, .46, .06], [.235, .56, .06], [.215, .66, .06], [.18, .76, .058], [.135, .85, .055], [.075, .92, .05]]) ball(mesh, x, y, 0, r, TRIM);
    for (const z of [1, -1]) { ball(mesh, -.075, .845, z * .1, .027, GEM, 12); ball(mesh, -.3, .665, z * .038, .014, DARK, 10); }
  }

  function piece(kind) {
    const mesh = { points: [], index: [] };
    if (kind === 'p') {
      lathe(mesh, [...foot(.28), [BODY, [.245, .18], [.15, .27], [.112, .38], [.115, .46]], [TRIM, [.115, .46], [.2, .485], [.2, .505], [.11, .535]]]);
      ball(mesh, 0, .665, 0, .168, BODY, 40);
    } else if (kind === 'r') {
      lathe(mesh, [...foot(.32), [BODY, [.275, .18], [.215, .29], [.195, .45], [.21, .57]], [TRIM, [.21, .57], [.27, .6], [.275, .63], [.26, .65]], [BODY, [.26, .65], [.29, .69], [.29, .735]], [BODY, [.29, .735], [.19, .735]], [DARK, [.19, .735], [.18, .7], [0, .7]]]);
      for (let i = 0; i < 6; i++) arc(mesh, .19, .29, .73, .88, i * Math.PI / 3 + .16, (i + 1) * Math.PI / 3 - .16, BODY);
    } else if (kind === 'b') {
      lathe(mesh, [...foot(.3), [BODY, [.255, .18], [.15, .32], [.105, .5], [.115, .64]], [TRIM, [.115, .64], [.2, .665], [.2, .69], [.125, .72]]]);
      // A slanted cut across the mitre.
      lathe(mesh, [[BODY, [.115, .72], [.17, .8], [.182, .88], [.15, .98], [.085, 1.07], [.03, 1.11]]], { steps: 9, sides: 56, alter: (radius, height, c, s, material) => Math.abs(height - .93 - c * radius * .95) < .03 && s > -.2 ? [radius * .86, DARK] : [radius, material] });
      ball(mesh, 0, 1.15, 0, .056, GEM, 20);
    } else if (kind === 'q') {
      lathe(mesh, [...foot(.335), [BODY, [.285, .18], [.18, .33], [.13, .58], [.14, .8]], [TRIM, [.14, .8], [.215, .825], [.215, .85], [.14, .885]], [BODY, [.14, .885], [.165, .96], [.25, 1.12]], [TRIM, [.25, 1.12], [.262, 1.14], [.225, 1.15]], [DARK, [.225, 1.15], [.19, 1.1]], [BODY, [.19, 1.1], [.14, 1.18], [0, 1.22]]]);
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .39; lathe(mesh, [[BODY, [.05, 1.12], [.03, 1.2], [.012, 1.235]]], { cx: Math.cos(a) * .238, cz: Math.sin(a) * .238, sides: 10, steps: 2 }); ball(mesh, Math.cos(a) * .245, 1.25, Math.sin(a) * .245, .036, GEM, 12); }
      ball(mesh, 0, 1.265, 0, .062, GEM, 20);
    } else if (kind === 'k') {
      lathe(mesh, [...foot(.345), [BODY, [.295, .18], [.19, .34], [.145, .62], [.16, .86]], [TRIM, [.16, .86], [.235, .885], [.235, .915], [.155, .95]], [BODY, [.155, .95], [.18, 1.04], [.25, 1.17]], [TRIM, [.25, 1.17], [.262, 1.195], [.24, 1.215]], [BODY, [.24, 1.215], [.15, 1.28], [0, 1.305]]]);
      block(mesh, 0, 1.42, 0, .085, .3, .085, GEM); block(mesh, 0, 1.45, 0, .25, .085, .085, GEM);
    } else { lathe(mesh, foot(.315)); lathe(mesh, [[BODY, [.277, .18], [.24, .21], [0, .22]]]); horse(mesh); }
    // The tall pieces are pressed down a little, so they hide less of the row behind them.
    const squash = { b: .9, q: .85, k: .85 }[kind];
    if (squash) for (let i = 1; i < mesh.points.length; i += 12) mesh.points[i] *= squash;
    return { points: new Float32Array(mesh.points), index: new Uint32Array(mesh.index) };
  }
  // Points spread over the surface become the debris when a piece is captured.
  function shards({ points }, amount = 280) {
    const list = [], step = Math.max(1, Math.floor(points.length / 12 / amount));
    for (let i = 0; i < points.length / 12; i += step) list.push([points[i * 12], points[i * 12 + 1], points[i * 12 + 2], points[i * 12 + 11]]);
    return list;
  }
  return { piece, shards, heights };
})();
if (typeof module !== 'undefined') module.exports = Sculpt;
