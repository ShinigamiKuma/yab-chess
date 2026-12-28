(function (root) {
  const files = 'abcdefgh';
  const value = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  const knight = [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
  const straight = [[1,0],[-1,0],[0,1],[0,-1]];
  const diagonal = [[1,1],[1,-1],[-1,1],[-1,-1]];
  const around = [...straight, ...diagonal];
  const other = side => side === 'w' ? 'b' : 'w';
  const color = piece => piece === piece.toUpperCase() ? 'w' : 'b';
  const pieceFor = (kind, side) => side === 'w' ? kind.toUpperCase() : kind;
  const square = (from, dx, dy) => {
    const x = from % 8 + dx;
    const y = Math.floor(from / 8) + dy;
    return x >= 0 && x < 8 && y >= 0 && y < 8 ? y * 8 + x : -1;
  };
  const name = index => files[index % 8] + (8 - Math.floor(index / 8));

  function position(fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1') {
    const [layout, side, rights, target, half] = fen.split(' ');
    return { board: [...layout.replaceAll('/', '').replace(/[1-8]/g, n => '.'.repeat(n))],
      side, rights: rights.replace('-', ''), ep: target === '-' ? -1 : (8 - Number(target[1])) * 8 + files.indexOf(target[0]), half: Number(half) };
  }

  function attacked(board, target, side) {
    function reaches(vectors, kinds, range) {
      for (const [dx, dy] of vectors) {
        for (let step = 1; step <= range; step++) {
          const i = square(target, dx * step, dy * step);
          if (i < 0) break;
          const piece = board[i];
          if (piece === '.') continue;
          if (color(piece) === side && kinds.includes(piece.toLowerCase())) return true;
          break;
        }
      }
      return false;
    }
    return reaches([[-1, side === 'w' ? 1 : -1], [1, side === 'w' ? 1 : -1]], 'p', 1)
      || reaches(knight, 'n', 1) || reaches(around, 'k', 1)
      || reaches(straight, 'rq', 7) || reaches(diagonal, 'bq', 7);
  }

  function checked(state, side = state.side) {
    return attacked(state.board, state.board.indexOf(pieceFor('k', side)), other(side));
  }

  function apply(state, move) {
    const { from, to, promotion, capture, rook } = move;
    const board = state.board.slice();
    const piece = board[from];
    const kind = piece.toLowerCase();
    board[from] = '.';
    if (capture !== undefined) board[capture] = '.';
    board[to] = promotion ? pieceFor(promotion, state.side) : piece;
    if (rook) {
      board[rook[1]] = board[rook[0]];
      board[rook[0]] = '.';
    }
    let rights = state.rights;
    if (kind === 'k') rights = rights.replace(state.side === 'w' ? /[KQ]/g : /[kq]/g, '');
    for (const [index, right] of [[0,'q'],[7,'k'],[56,'Q'],[63,'K']]) {
      if (from === index || to === index) rights = rights.replace(right, '');
    }
    return { board, side: other(state.side), rights,
      ep: kind === 'p' && Math.abs(from - to) === 16 ? (from + to) / 2 : -1,
      half: kind === 'p' || capture !== undefined ? 0 : state.half + 1 };
  }

  function legal(state) {
    const { board, side } = state;
    const enemy = other(side);
    const moves = [];
    for (let from = 0; from < 64; from++) {
      const piece = board[from];
      if (piece === '.' || color(piece) !== side) continue;
      const kind = piece.toLowerCase();
      function add(to, capture = board[to] === '.' ? undefined : to, rook) {
        const move = { from, to, capture, rook };
        if (kind === 'p' && (to < 8 || to >= 56)) {
          for (const promotion of 'qrbn') moves.push({ ...move, promotion });
        } else moves.push(move);
      }
      if (kind === 'p') {
        const dy = side === 'w' ? -1 : 1;
        const forward = square(from, 0, dy);
        if (board[forward] === '.') {
          add(forward);
          const double = square(from, 0, dy * 2);
          if (Math.floor(from / 8) === (side === 'w' ? 6 : 1) && board[double] === '.') add(double);
        }
        for (const dx of [-1, 1]) {
          const to = square(from, dx, dy);
          if (to < 0) continue;
          if (board[to] !== '.' && color(board[to]) === enemy) add(to);
          if (to === state.ep && board[to] === '.' && board[to - dy * 8] === pieceFor('p', enemy)) add(to, to - dy * 8);
        }
        continue;
      }
      const vectors = { n: knight, r: straight, b: diagonal, q: around, k: around }[kind];
      for (const [dx,dy] of vectors) {
        for (let step = 1; step <= (kind === 'n' || kind === 'k' ? 1 : 7); step++) {
          const to = square(from, dx * step, dy * step);
          if (to < 0) break;
          if (board[to] === '.') add(to);
          else {
            if (color(board[to]) === enemy) add(to);
            break;
          }
        }
      }
      if (kind === 'k' && from === (side === 'w' ? 60 : 4) && !checked(state)) {
        for (const [right, direction, rookOffset] of [['k',1,3],['q',-1,-4]]) {
          if (!state.rights.includes(pieceFor(right, side))) continue;
          const mid = from + direction;
          const to = mid + direction;
          const rookFrom = from + rookOffset;
          if (board[mid] !== '.' || board[to] !== '.' || board[rookFrom] !== pieceFor('r', side)) continue;
          if (direction < 0 && board[to - 1] !== '.') continue;
          if (!checked(apply(state, { from, to: mid }), side)) add(to, undefined, [rookFrom, mid]);
        }
      }
    }
    return moves.filter(move => !checked(apply(state, move), side));
  }

  function key(state, moves = legal(state)) {
    return [state.board.join(''), state.side, state.rights, moves.some(move => move.to === state.ep &&
      move.capture !== undefined && move.capture !== move.to) ? state.ep : -1].join('|');
  }

  function outcome(state, moves, repetitions) {
    if (!moves.length) return checked(state) ? 'checkmate' : 'stalemate';
    const minors = state.board.flatMap((piece, i) => /[bn]/i.test(piece) ? [[piece.toLowerCase(), (i % 8 + Math.floor(i / 8)) % 2]] : []);
    if (!/[pqr]/i.test(state.board.join('')) && (minors.length < 2 ||
      minors.every(([kind, parity]) => kind === 'b' && parity === minors[0][1]))) return 'insufficient material';
    if (state.half >= 150) return '75-move rule';
    if (repetitions >= 5) return 'fivefold repetition';
    return '';
  }

  function material(state) {
    return state.board.reduce((score, piece) => piece === '.' ? score :
      score + (color(piece) === state.side ? 1 : -1) * value[piece.toLowerCase()], 0);
  }

  function bareKing(current) {
    let whiteHasPieces = false;
    let blackHasPieces = false;
    for (const piece of current.board) {
      if (piece === '.' || piece.toLowerCase() === 'k') continue;
      if (color(piece) === 'w') whiteHasPieces = true;
      else blackHasPieces = true;
      if (whiteHasPieces && blackHasPieces) return null;
    }
    if (whiteHasPieces === blackHasPieces) return null;
    return whiteHasPieces ? 'b' : 'w';
  }

  function opponent(state, depth, random = Math.random) {
    const defender = bareKing(state);
    const matingEndgame = defender && /[qr]/i.test(state.board.join(''));
    const searchDepth = matingEndgame ? Math.max(2, depth) : depth;
    function evaluate(current) {
      const score = current.board.reduce((score, piece, index) => {
        if (piece === '.') return score;
        const kind = piece.toLowerCase();
        const rank = Math.floor(index / 8);
        const center = 7 - Math.abs(index % 8 - 3.5) - Math.abs(rank - 3.5);
        const advance = color(piece) === 'w' ? 6 - rank : rank - 1;
        const bonus = kind === 'p' ? advance * 7 + center * 3 : kind === 'k' ? 0 : center * 6;
        return score + (color(piece) === current.side ? 1 : -1) * (value[kind] + bonus);
      }, 0);
      if (!matingEndgame) return score;
      const weak = current.board.indexOf(pieceFor('k', defender));
      const strong = current.board.indexOf(pieceFor('k', other(defender)));
      const edge = Math.abs(weak % 8 - 3.5) + Math.abs((weak >> 3) - 3.5);
      const distance = Math.abs(weak % 8 - strong % 8) + Math.abs((weak >> 3) - (strong >> 3));
      return score + (defender === current.side ? -1 : 1) * (edge * 20 + (14 - distance) * 8);
    }
    function ordered(current) {
      const priority = move => (move.capture === undefined ? 0 : value[current.board[move.capture].toLowerCase()]) +
        (move.promotion ? value[move.promotion] : 0);
      return legal(current).sort((a, b) => priority(b) - priority(a));
    }
    function score(current, remaining, alpha, beta) {
      const moves = ordered(current);
      if (outcome(current, moves, 0)) return checked(current) && moves.length === 0 ? -100000 - remaining : 0;
      if (!remaining) return evaluate(current);
      for (const move of moves) {
        alpha = Math.max(alpha, -score(apply(current, move), remaining - 1, -beta, -alpha));
        if (alpha >= beta) break;
      }
      return alpha;
    }
    let best;
    let top = -Infinity;
    for (const move of ordered(state)) {
      const noise = random() * (depth === 1 && !matingEndgame ? 130 : 6);
      const candidate = -score(apply(state, move), searchDepth - 1, -Infinity, noise - top) + noise;
      if (candidate > top) { top = candidate; best = move; }
    }
    return best;
  }

  const rules = { position, legal, apply, checked, key, outcome, material, opponent, name, other, color };
  if (typeof module !== 'undefined') module.exports = rules;
  else root.Chess = rules;
})(globalThis);
