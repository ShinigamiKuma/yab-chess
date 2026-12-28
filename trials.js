// Dojo Trials. Apart from the Royal Fork, which comes from the original game, these positions were
// found by letting the engine play itself and keeping the moments with exactly one winning first move.
// benchmark.mjs proves every one of them again.
const trials = [
  { belt: 'white', count: 1, goal: 'Mate in 1', fen: 'r4k2/1bp2p2/5Qp1/2n5/p1B1pb2/2B1P2P/PPP3P1/R4RK1 w - - 0 1' },
  { belt: 'white', count: 1, goal: 'Mate in 1', fen: 'r1b1k2r/ppppbp1p/n4B2/3pQ3/8/2N2N2/1PP1PPBP/R3K1R1 w Qkq - 0 1' },
  { belt: 'white', count: 1, goal: 'Mate in 1', fen: 'rk3b1r/4pppp/2Q1b3/Bp1p4/P2P2n1/4P3/1P3P1P/R3K2R w KQ - 0 1' },
  { belt: 'white', count: 1, goal: 'Mate in 1', fen: '1r5k/1p5p/1n2b3/p1bp4/8/2NB1Q2/PPP2P1P/1K2R1R1 w - - 0 1' },
  { belt: 'white', count: 1, goal: 'Mate in 1', fen: '5k1r/1p3pp1/3p4/3P3p/2P1RKb1/5p2/1r5P/4R3 w - - 0 1' },
  { belt: 'green', take: 'q', goal: 'The Royal Fork: win the queen', fen: 'r5k1/p4ppp/2q5/3N4/8/8/5PPP/3R2K1 w - - 0 1', line: ['d5e7', 'g8f8', 'e7c6'] },
  { belt: 'green', take: 'b', goal: 'Win the bishop', fen: '8/5pb1/1k4p1/2N5/1r5P/3KBN2/5P2/8 w - - 0 1', line: ['c5e6', 'b6c6', 'e6g7'] },
  { belt: 'green', take: 'n', goal: 'Win the knight', fen: '1n2kbnr/2p1pp1p/6p1/1bN5/1P1Pp2P/4B1P1/1P3P2/R3K1NR w k - 0 1', line: ['a1a8', 'f7f5', 'a8b8'] },
  { belt: 'green', take: 'b', goal: 'Win the bishop', fen: '1r1r4/pp3pp1/1p6/1B2k2p/P3b3/4P1N1/1K3PPP/R4R2 w - - 0 1', line: ['f2f4', 'e5e6', 'g3e4'] },
  { belt: 'green', take: 'q', goal: 'Trap and win the queen', fen: '1r3b1r/1ppkp1pp/2n1pn2/pB1pP3/1q1P4/2N2P2/PPP3PP/R1BQK2R w KQ - 0 1', line: ['a2a3', 'b4b5', 'c3b5'] },
  { belt: 'red', count: 2, goal: 'Mate in 2', fen: '3Bkr2/1p4p1/5p1p/p4Q2/2B1P1P1/2R4K/1PP5/5R2 w - - 0 1' },
  { belt: 'red', count: 2, goal: 'Mate in 2', fen: 'r1k3r1/pp2np2/3Q1Bp1/1Bp1P3/1b2p3/2N1P2P/PPP2P2/R3K2R w KQ - 0 1' },
  { belt: 'red', count: 2, goal: 'Mate in 2', fen: '2R5/2R5/p2k4/3p1p1p/p4P2/Pq1NP2P/1B1K4/8 w - - 0 1' },
  { belt: 'red', count: 2, goal: 'Mate in 2', fen: '5rnr/2p1bpp1/p3k2p/n5P1/1p2NPP1/4P1N1/PPP5/R1BQK2R w Q - 0 1' },
  { belt: 'red', count: 2, goal: 'Mate in 2', fen: '8/R4p2/2p1kp1R/2P5/4PKP1/8/8/8 w - - 0 1' },
  { belt: 'black', count: 3, goal: 'Mate in 3', fen: '3k4/2R2pp1/1R6/6p1/6P1/4K2P/P7/8 w - - 0 1' },
  { belt: 'black', count: 3, goal: 'Mate in 3', fen: '3k4/p6Q/2pp4/8/5B2/P4P2/P1n3PP/6K1 w - - 0 1' },
  { belt: 'black', count: 3, goal: 'Mate in 3', fen: '1r2k3/8/8/3p1pp1/3N4/2R3P1/PP1B4/3K3R w - - 0 1' },
  { belt: 'black', count: 3, goal: 'Mate in 3', fen: '8/8/kBp5/2P5/1p2P3/P3K1P1/2P5/1R3R2 w - - 0 1' },
  { belt: 'black', count: 3, goal: 'Mate in 3', fen: '4Q3/7P/8/k1p5/5K2/P1p5/2P5/8 w - - 0 1' }
];
if (typeof module !== 'undefined') module.exports = { trials };
