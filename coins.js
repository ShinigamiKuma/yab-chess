// One coin for the whole game: one number, one place that pays it, and one price list.
// Coins are play money. They are saved with the player's progress and can never be bought.
const Coins = (() => {
  const most = 1e9;
  const prices = {
    final: { 5: 6, 10: 12, 20: 30, 30: 60 }, // A finish. Without a mistake it pays half as much again.
    knockout: 1,                              // A rival in the room. Practice dummies pay nothing.
    stage: index => 40 + index * 10, again: index => 10 + index * 12,
    star: 5,
    chess: { base: 20, step: 10, spar: 15, draw: 10, loss: 5, friendWin: 25, friend: 10, turns: 10 }
  };
  const clean = value => Number.isInteger(value) && value > 0 ? Math.min(most, value) : 0;
  const final = (size, slips) => prices.final[size] * (slips ? 1 : 1.5);
  // Harder rivals pay more. A game between friends pays both, but only a real one, so giving up at once earns nothing.
  function chess({ mode, index = -1, won, drawn, turns }) {
    const p = prices.chess, real = turns >= p.turns;
    if (mode === 'local') return real ? p.friend : 0;
    if (mode === 'online') return !real ? 0 : won ? p.friendWin : p.friend;
    if (won) return index < 0 ? p.spar : p.base + index * p.step;
    return !real ? 0 : drawn ? p.draw : p.loss;
  }
  const have = () => clean(progress.coins);
  function pay(amount) {
    const before = have(); progress.coins = clean(before + amount); save();
    // A little secret: a tune for every hundred coins.
    if (Math.floor(have() / 100) > Math.floor(before / 100)) Sound.play('kazoo');
    return amount;
  }
  return { prices, clean, final, chess, have, pay };
})();
if (typeof module !== 'undefined') module.exports = Coins;
