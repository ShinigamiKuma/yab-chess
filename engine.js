// The computer players. buildEngine() is self-contained so the same code can run in a worker
// (made from its own source text, which also works from file://), on the page, or in Node.
function buildEngine() {
  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
  const MATE = 30000, FAR = 29000;
  const letters = ' pnbrqk';
  const worth = [0, 100, 320, 330, 500, 900, 0];
  const board = new Int8Array(128);
  let side = 0, castle = 0, ep = -1, half = 0, h1 = 0, h2 = 0;
  const kings = [0, 0];
  const undo = [];
  let path = [];

  // Piece-square tables, seen from White with the eighth rank first.
  const table = {
    [P]: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
    [N]: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    [B]: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    [R]: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
    [Q]: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    [K]: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20]
  };
  const kingEnd = [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50];
  const passed = [0, 90, 60, 35, 20, 10, 5, 0];
  const at = (color, sq) => ((color ? 7 - (sq >> 4) : sq >> 4) << 3) + (sq & 7);

  // Zobrist keys from a fixed seed, so searches repeat exactly.
  let seed = 88172645;
  const bits = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
  const keys1 = Int32Array.from({ length: 16 * 128 }, bits), keys2 = Int32Array.from({ length: 16 * 128 }, bits);
  const right1 = Int32Array.from({ length: 16 }, bits), right2 = Int32Array.from({ length: 16 }, bits);
  const ep1 = Int32Array.from({ length: 128 }, bits), ep2 = Int32Array.from({ length: 128 }, bits);
  const turn1 = bits(), turn2 = bits();

  const steps = { [N]: [-33, -31, -18, -14, 14, 18, 31, 33], [B]: [-17, -15, 15, 17], [R]: [-16, -1, 1, 16] };
  steps[Q] = steps[K] = [...steps[B], ...steps[R]];

  function put(sq, piece) { board[sq] = piece; h1 ^= keys1[piece * 128 + sq]; h2 ^= keys2[piece * 128 + sq]; }
  function lift(sq) { const piece = board[sq]; h1 ^= keys1[piece * 128 + sq]; h2 ^= keys2[piece * 128 + sq]; board[sq] = 0; return piece; }

  function load(state) {
    board.fill(0);
    h1 = h2 = 0;
    undo.length = 0;
    state.board.forEach((letter, i) => {
      if (letter === '.') return;
      const kind = letters.indexOf(letter.toLowerCase());
      const color = letter === letter.toLowerCase() ? 1 : 0;
      const sq = (i >> 3) * 16 + (i & 7);
      put(sq, kind | color << 3);
      if (kind === K) kings[color] = sq;
    });
    side = state.side === 'w' ? 0 : 1;
    castle = ['K', 'Q', 'k', 'q'].reduce((sum, letter, i) => sum + (state.rights.includes(letter) ? 1 << i : 0), 0);
    ep = state.ep < 0 ? -1 : (state.ep >> 3) * 16 + (state.ep & 7);
    half = state.half;
    if (side) { h1 ^= turn1; h2 ^= turn2; }
    h1 ^= right1[castle]; h2 ^= right2[castle];
    // An en passant square only matters when a pawn can use it.
    if (ep >= 0 && !epUsable()) ep = -1;
    if (ep >= 0) { h1 ^= ep1[ep]; h2 ^= ep2[ep]; }
  }

  function epUsable() {
    const from = ep + (side ? -16 : 16), pawn = P | side << 3;
    return (!(from - 1 & 0x88) && board[from - 1] === pawn) || (!(from + 1 & 0x88) && board[from + 1] === pawn);
  }

  function attacked(sq, by) {
    const color = by << 3, dir = by ? -16 : 16;
    if (!(sq + dir - 1 & 0x88) && board[sq + dir - 1] === (P | color)) return true;
    if (!(sq + dir + 1 & 0x88) && board[sq + dir + 1] === (P | color)) return true;
    for (const d of steps[N]) if (!(sq + d & 0x88) && board[sq + d] === (N | color)) return true;
    for (let i = 0; i < 8; i++) {
      const d = steps[Q][i], slider = i < 4 ? B : R;
      let to = sq + d, first = true;
      while (!(to & 0x88)) {
        const piece = board[to];
        if (piece) {
          if (piece >> 3 === by) {
            const kind = piece & 7;
            if (kind === slider || kind === Q || first && kind === K) return true;
          }
          break;
        }
        to += d; first = false;
      }
    }
    return false;
  }
  const checked = () => attacked(kings[side], side ^ 1);

  // Moves pack from | to << 7 | promotion << 14 | flag << 17. Flags: 1 en passant, 2 castling, 3 double step.
  function generate(noisy) {
    const list = [], color = side << 3;
    for (let from = 0; from < 128; from++) {
      if (from & 0x88) { from += 7; continue; }
      const piece = board[from];
      if (!piece || piece >> 3 !== side) continue;
      const kind = piece & 7;
      if (kind === P) {
        const dir = side ? 16 : -16, last = side ? 7 : 0, to = from + dir;
        const add = target => {
          if (target >> 4 === last) { list.push(from | target << 7 | Q << 14); if (!noisy) for (const kindTo of [N, R, B]) list.push(from | target << 7 | kindTo << 14); }
          else list.push(from | target << 7);
        };
        if (!board[to]) {
          if (!noisy || to >> 4 === last) add(to);
          if (!noisy && from >> 4 === (side ? 1 : 6) && !board[to + dir]) list.push(from | to + dir << 7 | 3 << 17);
        }
        for (const dx of [-1, 1]) {
          const target = to + dx;
          if (target & 0x88) continue;
          if (board[target] && board[target] >> 3 !== side) add(target);
          else if (target === ep) list.push(from | target << 7 | 1 << 17);
        }
        continue;
      }
      for (const d of steps[kind]) {
        let to = from + d;
        while (!(to & 0x88)) {
          const target = board[to];
          if (target) { if (target >> 3 !== side) list.push(from | to << 7); break; }
          if (!noisy) list.push(from | to << 7);
          if (kind === N || kind === K) break;
          to += d;
        }
      }
      if (kind === K && !noisy && castle >> side * 2 & 3 && from === (side ? 4 : 116) && !checked()) {
        const enemy = side ^ 1;
        if (castle >> side * 2 & 1 && !board[from + 1] && !board[from + 2] && board[from + 3] === (R | color) && !attacked(from + 1, enemy)) list.push(from | from + 2 << 7 | 2 << 17);
        if (castle >> side * 2 & 2 && !board[from - 1] && !board[from - 2] && !board[from - 3] && board[from - 4] === (R | color) && !attacked(from - 1, enemy)) list.push(from | from - 2 << 7 | 2 << 17);
      }
    }
    return list;
  }

  const rightsAt = new Int8Array(128).fill(15);
  rightsAt[0] = 7; rightsAt[7] = 11; rightsAt[4] = 3; rightsAt[112] = 13; rightsAt[119] = 14; rightsAt[116] = 12;

  // Returns false, with the position restored, if the move leaves the mover in check.
  function make(move) {
    const from = move & 127, to = move >> 7 & 127, promotion = move >> 14 & 7, flag = move >> 17;
    const target = flag === 1 ? to + (side ? -16 : 16) : to;
    const record = { move, taken: 0, target, castle, ep, half, h1, h2 };
    undo.push(record);
    path.push(h1);
    if (board[target]) record.taken = lift(target);
    const piece = lift(from);
    put(to, promotion ? promotion | side << 3 : piece);
    if ((piece & 7) === K) kings[side] = to;
    if (flag === 2) { const king = to > from; put(king ? from + 1 : from - 1, lift(king ? from + 3 : from - 4)); }
    h1 ^= right1[castle]; h2 ^= right2[castle];
    castle &= rightsAt[from] & rightsAt[to];
    h1 ^= right1[castle]; h2 ^= right2[castle];
    if (ep >= 0) { h1 ^= ep1[ep]; h2 ^= ep2[ep]; }
    half = record.taken || (piece & 7) === P ? 0 : half + 1;
    side ^= 1; h1 ^= turn1; h2 ^= turn2;
    ep = flag === 3 ? (from + to) / 2 : -1;
    if (ep >= 0 && !epUsable()) ep = -1;
    if (ep >= 0) { h1 ^= ep1[ep]; h2 ^= ep2[ep]; }
    if (attacked(kings[side ^ 1], side)) { unmake(); return false; }
    return true;
  }

  function unmake() {
    const record = undo.pop();
    path.pop();
    side ^= 1;
    const { move, target } = record;
    const from = move & 127, to = move >> 7 & 127;
    const piece = move >> 14 & 7 ? P | side << 3 : board[to];
    board[to] = 0;
    board[from] = piece;
    if (record.taken) board[target] = record.taken;
    if ((piece & 7) === K) kings[side] = from;
    if (move >> 17 === 2) { const king = to > from; board[king ? from + 3 : from - 4] = board[king ? from + 1 : from - 1]; board[king ? from + 1 : from - 1] = 0; }
    ({ castle, ep, half, h1, h2 } = record);
  }

  function evaluate() {
    let mid = 0, end = 0, phase = 0, count = 0;
    const bishops = [0, 0], pawns = [[0,0,0,0,0,0,0,0], [0,0,0,0,0,0,0,0]], far = [[9,9,9,9,9,9,9,9], [9,9,9,9,9,9,9,9]], list = [];
    const force = [0, 0];
    for (let sq = 0; sq < 120; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const piece = board[sq];
      if (!piece) continue;
      const color = piece >> 3, kind = piece & 7, sign = color ? -1 : 1, place = at(color, sq);
      count++;
      if (kind === K) { mid += sign * table[K][place]; end += sign * kingEnd[place]; continue; }
      const value = worth[kind] + table[kind][place];
      mid += sign * value; end += sign * value;
      force[color] += worth[kind];
      phase += kind === P ? 0 : kind === Q ? 4 : kind === R ? 2 : 1;
      if (kind === B) bishops[color]++;
      if (kind === P) {
        const file = sq & 7, rank = place >> 3;
        pawns[color][file]++;
        far[color][file] = Math.min(far[color][file], rank);
        list.push(color, file, rank);
      } else if (kind !== N) {
        let open = 0;
        for (const d of steps[kind]) for (let to = sq + d; !(to & 0x88); to += d) { open++; if (board[to]) break; }
        mid += sign * open * (kind === Q ? 1 : 3); end += sign * open * (kind === Q ? 2 : 4);
      } else if (kind === R) mid += sign * 4;
    }
    for (let i = 0; i < list.length; i += 3) {
      const color = list[i], file = list[i + 1], rank = list[i + 2], sign = color ? -1 : 1, mine = pawns[color], theirs = far[color ^ 1];
      if (mine[file] > 1) { mid -= sign * 8; end -= sign * 14; }
      if (!mine[file - 1] && !mine[file + 1]) { mid -= sign * 10; end -= sign * 12; }
      let free = true;
      // An enemy pawn on this or a neighbouring file, still ahead, can stop it.
      for (let f = Math.max(0, file - 1); f <= Math.min(7, file + 1); f++) if (theirs[f] !== 9 && 7 - theirs[f] >= 0 && blocks(color, f, rank)) free = false;
      if (free) { mid += sign * passed[rank] / 2; end += sign * passed[rank] * 1.4; }
    }
    if (bishops[0] > 1) { mid += 25; end += 40; }
    if (bishops[1] > 1) { mid -= 25; end -= 40; }
    for (const color of [0, 1]) {
      // Pawns in front of a castled king.
      const king = kings[color], sign = color ? -1 : 1, dir = color ? 16 : -16;
      for (const dx of [-1, 0, 1]) { const sq = king + dir + dx; if (!(sq & 0x88) && board[sq] === (P | color << 3)) mid += sign * 10; }
    }
    phase = Math.min(24, phase);
    let score = (mid * phase + end * (24 - phase)) / 24;
    // Drive a lone king to the edge and walk the other king over.
    const lead = force[0] - force[1];
    if (Math.abs(lead) >= 400 && Math.min(force[0], force[1]) < 400) {
      const strong = lead > 0 ? 0 : 1, weakKing = kings[strong ^ 1], strongKing = kings[strong];
      const edge = Math.abs((weakKing & 7) - 3.5) + Math.abs((weakKing >> 4) - 3.5);
      const gap = Math.abs((weakKing & 7) - (strongKing & 7)) + Math.abs((weakKing >> 4) - (strongKing >> 4));
      score += (strong ? -1 : 1) * (edge * 16 + (14 - gap) * 8);
    }
    if (count <= 4 && !list.length && force[0] < 400 && force[1] < 400) score = 0;
    return Math.round(side ? -score : score) + 8;
  }
  function blocks(color, file, rank) {
    const pawn = P | (color ^ 1) << 3;
    for (let r = rank - 1; r > 0; r--) if (board[(color ? 7 - r : r) * 16 + file] === pawn) return true;
    return false;
  }

  const size = 1 << 18;
  const ttKey = new Int32Array(size), ttMove = new Int32Array(size), ttScore = new Int16Array(size), ttInfo = new Uint8Array(size);
  let killers = [], quiet = new Int32Array(128 * 128), nodes = 0, stopAt = 0, stopped = false;
  const clock = () => (typeof performance === 'undefined' ? Date : performance).now();

  function order(moves, best, ply) {
    const rate = move => {
      if (move === best) return 1e9;
      const from = move & 127, to = move >> 7 & 127, taken = board[to] & 7 || (move >> 17 === 1 ? P : 0);
      if (taken) return 1e7 + worth[taken] * 16 - worth[board[from] & 7];
      if (move >> 14 & 7) return 9e6 + (move >> 14 & 7);
      if (killers[ply]?.[0] === move) return 8e6;
      if (killers[ply]?.[1] === move) return 7e6;
      return quiet[from * 128 + to];
    };
    const rated = moves.map(move => [rate(move), move]);
    rated.sort((a, b) => b[0] - a[0]);
    return rated;
  }

  function settle(alpha, beta, ply) {
    nodes++;
    if (!(nodes & 1023) && clock() > stopAt) stopped = true;
    if (stopped) return 0;
    const inCheck = checked();
    if (!inCheck || ply > 40) {
      const still = evaluate();
      if (still >= beta || ply > 40) return still;
      if (still > alpha) alpha = still;
      const floor = still;
      for (const [, move] of order(generate(true), 0, 99)) {
        const taken = board[move >> 7 & 127] & 7;
        if (!(move >> 14 & 7) && floor + worth[taken || P] + 180 < alpha) continue;
        if (!make(move)) continue;
        const score = -settle(-beta, -alpha, ply + 1);
        unmake();
        if (stopped) return 0;
        if (score >= beta) return score;
        if (score > alpha) alpha = score;
      }
      return alpha;
    }
    let any = false;
    for (const [, move] of order(generate(false), 0, 99)) {
      if (!make(move)) continue;
      any = true;
      const score = -settle(-beta, -alpha, ply + 1);
      unmake();
      if (stopped) return 0;
      if (score >= beta) return score;
      if (score > alpha) alpha = score;
    }
    return any ? alpha : ply - MATE;
  }

  function repeated() {
    for (let i = path.length - 2, back = 0; i >= 0 && back < half; i -= 2, back += 2) if (path[i] === h1) return true;
    return false;
  }

  function search(depth, alpha, beta, ply, skipNull) {
    if (ply && (half >= 100 || repeated())) return 0;
    const inCheck = checked();
    if (inCheck) depth++;
    if (depth <= 0 || ply > 60) return settle(alpha, beta, ply);
    nodes++;
    if (!(nodes & 1023) && clock() > stopAt) stopped = true;
    if (stopped) return 0;
    const slot = (h1 & size - 1), known = ttKey[slot] === h2;
    let best = known ? ttMove[slot] : 0;
    if (known && ply && ttInfo[slot] >> 2 >= depth) {
      let score = ttScore[slot];
      if (score > FAR) score -= ply; else if (score < -FAR) score += ply;
      const kind = ttInfo[slot] & 3;
      if (kind === 0 || kind === 1 && score >= beta || kind === 2 && score <= alpha) return score;
    }
    if (!skipNull && ply && !inCheck && depth >= 3 && beta < FAR && heavy() && evaluate() >= beta) {
      const saved = ep, a = h1, b = h2;
      if (ep >= 0) { h1 ^= ep1[ep]; h2 ^= ep2[ep]; }
      ep = -1; side ^= 1; h1 ^= turn1; h2 ^= turn2; path.push(a);
      const score = -search(depth - 3, -beta, -beta + 1, ply + 1, true);
      path.pop(); side ^= 1; ep = saved; h1 = a; h2 = b;
      if (stopped) return 0;
      if (score >= beta) return score > FAR ? beta : score;
    }
    const start = alpha;
    let top = -MATE * 2, played = 0;
    for (const [rate, move] of order(generate(false), best, ply)) {
      if (!make(move)) continue;
      played++;
      let score;
      if (played === 1) score = -search(depth - 1, -beta, -alpha, ply + 1);
      else {
        const trim = depth >= 3 && played > 4 && rate < 7e6 && !inCheck && !checked() ? played > 12 ? 2 : 1 : 0;
        score = -search(depth - 1 - trim, -alpha - 1, -alpha, ply + 1);
        if (score > alpha && (trim || score < beta)) score = -search(depth - 1, -beta, -alpha, ply + 1);
      }
      unmake();
      if (stopped) return 0;
      if (score > top) { top = score; best = move; }
      if (score > alpha) alpha = score;
      if (alpha >= beta) {
        if (rate < 7e6 || killers[ply]?.includes(move)) {
          if (killers[ply]?.[0] !== move) killers[ply] = [move, killers[ply]?.[0]];
          const index = (move & 127) * 128 + (move >> 7 & 127);
          quiet[index] = Math.min(6e6, quiet[index] + depth * depth);
        }
        break;
      }
    }
    if (!played) return inCheck ? ply - MATE : 0;
    ttKey[slot] = h2; ttMove[slot] = best;
    ttScore[slot] = top > FAR ? top + ply : top < -FAR ? top - ply : top;
    ttInfo[slot] = Math.min(63, depth) << 2 | (top >= beta ? 1 : top <= start ? 2 : 0);
    return top;
  }
  function heavy() {
    const color = side << 3;
    for (let sq = 0; sq < 120; sq++) { if (sq & 0x88) { sq += 7; continue; } const piece = board[sq]; if (piece >> 3 === side && piece && (piece & 7) > P && (piece & 7) < K && (piece & 8) === color) return true; }
    return false;
  }

  function prepare(state, past, time) {
    load(state);
    path = [];
    // Positions already on the board count as repetitions.
    for (const old of past || []) { load(old); path.push(h1); }
    load(state);
    killers = []; quiet.fill(0); nodes = 0; stopped = false; stopAt = clock() + time;
  }
  const plain = move => {
    const flat = sq => (sq >> 4) * 8 + (sq & 7);
    return { from: flat(move & 127), to: flat(move >> 7 & 127), promotion: move >> 14 & 7 ? letters[move >> 14 & 7] : undefined };
  };
  const legal = () => generate(false).filter(move => make(move) && (unmake(), true));

  // Strongest move within the depth and time given.
  function best(state, { depth = 6, time = 600, past = [] } = {}) {
    prepare(state, past, time);
    const moves = legal();
    if (!moves.length) return null;
    let found = moves[0], score = 0, reached = 0;
    for (let d = 1; d <= depth; d++) {
      const value = search(d, -MATE * 2, MATE * 2, 0, true);
      if (stopped) break;
      const slot = h1 & size - 1;
      if (ttKey[slot] === h2 && moves.includes(ttMove[slot])) found = ttMove[slot];
      score = value; reached = d;
      if (Math.abs(value) > FAR && MATE - Math.abs(value) <= d) break;
    }
    return { ...plain(found), score, depth: reached, nodes };
  }

  // Every legal move with its own score, strongest first.
  function rank(state, { depth = 3, time = 1500, past = [] } = {}) {
    prepare(state, past, time);
    let list = legal().map(move => ({ move, score: 0 }));
    for (let d = 1; d <= depth; d++) {
      const next = [];
      for (const { move } of list) {
        make(move);
        const score = -search(d - 1, -MATE * 2, MATE * 2, 1);
        unmake();
        if (stopped) break;
        next.push({ move, score });
      }
      if (stopped) break;
      list = next.sort((a, b) => b.score - a.score);
    }
    return list.map(({ move, score }) => ({ ...plain(move), score }));
  }

  // An opponent's choice. `taste` bends a sound search toward a personality.
  // A named plan (Taurus: rooks on open files) breaks ties among moves that are nearly as sound as the best.
  // It never sees a move worse than 60 centipawns below the best, so it cannot override a mate or a loss.
  function planBonus(state, move, plan) {
    if (plan !== 'taurus' || state.board[move.from].toLowerCase() !== 'r') return 0;
    const file = move.to % 8;
    if (file === move.from % 8) return 0;
    const own = state.side === 'w' ? 'P' : 'p', enemy = state.side === 'w' ? 'p' : 'P';
    let mine = 0, theirs = 0;
    for (let row = 0; row < 8; row++) { const piece = state.board[row * 8 + file]; if (piece === own) mine++; else if (piece === enemy) theirs++; }
    if (mine) return 0;
    return theirs ? 15 : 30;
  }

  function choose(state, brain, random = Math.random) {
    const { depth = 3, time = 700, noise = 0, slip = 0, taste = {}, past = [], plan = '' } = brain;
    if (!noise && !slip && !Object.keys(taste).length && !plan) return best(state, { depth, time, past });
    const list = rank(state, { depth, time, past });
    if (!list.length) return null;
    const top = list[0];
    if (top.score > FAR && random() > slip) return top;
    if (random() < slip) {
      // A human kind of mistake: a playable move, rarely the very worst one.
      const loose = list.filter(move => move.score > top.score - 350);
      return loose[Math.floor(random() * loose.length)];
    }
    let pick = top, high = -Infinity;
    for (const move of list) {
      const kind = state.board[move.from].toLowerCase();
      const taken = state.board[move.to] !== '.';
      let bonus = random() * noise + (taste[kind] || 0) + (taken ? taste.capture || 0 : 0);
      if (taste.check || taste.hunt) {
        load(state);
        const coded = legal().find(option => { const p = plain(option); return p.from === move.from && p.to === move.to && p.promotion === move.promotion; });
        make(coded);
        if (checked()) bonus += taste.check || 0;
        const to = coded >> 7 & 127, king = kings[side];
        bonus += (taste.hunt || 0) * (7 - Math.max(Math.abs((to & 7) - (king & 7)), Math.abs((to >> 4) - (king >> 4)))) / 7;
        unmake();
      }
      const value = move.score + bonus + (move.score >= top.score - 60 ? planBonus(state, move, plan) : 0);
      if (value > high) { high = value; pick = move; }
    }
    return pick;
  }

  function perft(state, depth) {
    load(state);
    path = [];
    const walk = left => left ? generate(false).reduce((sum, move) => { if (!make(move)) return sum; const count = walk(left - 1); unmake(); return sum + count; }, 0) : 1;
    return walk(depth);
  }

  // The number of moves needed to force mate, or 0 if there is none within `limit`.
  function mateIn(state, limit) {
    load(state);
    path = [];
    const attack = n => generate(false).some(move => { if (!make(move)) return false; const good = defend(n - 1); unmake(); return good; });
    const defend = n => {
      const inCheck = checked();
      if (!n && !inCheck) return false;
      let any = false;
      for (const move of generate(false)) {
        if (!make(move)) continue;
        any = true;
        const lost = n > 0 && attack(n);
        unmake();
        if (!lost) return false;
      }
      return any || inCheck;
    };
    for (let n = 1; n <= limit; n++) if (attack(n)) return n;
    return 0;
  }

  return { best, rank, choose, perft, mateIn, MATE, FAR };
}

const Engine = (() => {
  const local = buildEngine();
  let worker = null, ticket = 0;
  const waiting = new Map();
  function fail() {
    worker = null;
    for (const { resolve, job, args } of waiting.values()) resolve(local[job](...args));
    waiting.clear();
  }
  try {
    if (typeof Worker !== 'undefined' && typeof document !== 'undefined') {
      const source = 'const engine=(' + buildEngine + ')();onmessage=e=>{const[id,job,args]=e.data;postMessage([id,engine[job](...args)])}';
      worker = new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })));
      worker.onmessage = event => { const [id, value] = event.data; waiting.get(id)?.resolve(value); waiting.delete(id); };
      worker.onerror = event => { event.preventDefault(); fail(); };
    }
  } catch { worker = null; }
  // Run a job off the page when possible. Without a worker it runs here after a short pause.
  function ask(job, ...args) {
    return new Promise(resolve => {
      if (!worker) {
        // On the page itself, think briefly so the picture never freezes for long.
        if (args[1]?.time) args[1] = { ...args[1], time: Math.min(args[1].time, 350) };
        setTimeout(() => resolve(local[job](...args)), 20);
        return;
      }
      waiting.set(++ticket, { resolve, job, args });
      worker.postMessage([ticket, job, args]);
    });
  }
  return { ...local, ask, threaded: () => Boolean(worker) };
})();
if (typeof module !== 'undefined') module.exports = { Engine, buildEngine };
