// Reminds people to keep a save file, because a browser forgets everything when its site data is cleared.
// It asks on the menu only, at most once per visit: after a big win, when the last file is a week old, or when there is none.
const Backup = (() => {
  const $ = id => document.getElementById(id), DAY = 864e5, key = () => store + ':asked';
  const once = () => { try { return sessionStorage.getItem('yab-asked') === '1'; } catch { return false; } };
  const asked = () => { try { return Number(localStorage.getItem(key())) || 0; } catch { return 0; } };
  // Rivals beaten, bosses of Crown Quest and ranks of the 3D story. When this grows, there is something new to lose.
  const wins = () => (progress.beaten || 0) + (progress.quest?.bosses || 0) + (progress.world?.top || 0);
  const worth = () => wins() > 0 || Coins.have() - (progress.once?.coins3000 ? 3000 : 0) >= 1100 || (progress.world?.hero?.level || 1) > 2;
  // Why to ask now, or '' for no reason. No page access, so a test can call it.
  function reason({ player, file, big, last, now }) {
    if (now - last < DAY && !(big > last)) return '';
    if (!player) return now - last < 3 * DAY && !(big > last) ? '' : 'guest';
    return !file ? 'none' : big > file ? 'win' : now - file > 7 * DAY ? 'old' : '';
  }
  const words = {
    guest: ['Your progress can vanish', 'It is only in this browser. If someone clears its site data, it is gone. Make a player and keep a save file. It takes a minute.', 'Make my player'],
    none: ['Keep a save file', 'You do not have one yet. If this browser is cleared, the file brings everything back.', 'Save file now'],
    win: ['Big win! Keep it safe', 'Your save file is older than this win. Make a new one.', 'Save file now'],
    old: ['Time for a new save file', 'Your last one is more than a week old.', 'Save file now']
  };
  async function check() {
    if (once() || !worth()) return;
    if (wins() > (progress.bigWins || 0)) { progress.bigWins = wins(); progress.bigAt = Date.now(); save(); }
    const file = (await Vault.lastFile())?.when || 0, why = reason({ player: Vault.player, file, big: progress.bigAt || 0, last: asked(), now: Date.now() });
    if (!why || document.body.dataset.screen !== 'title' || document.querySelector('dialog[open]')) return;
    try { sessionStorage.setItem('yab-asked', '1'); localStorage.setItem(key(), Date.now()); } catch { /* It may ask again. */ }
    const [title, text, go] = words[why]; $('backup-title').textContent = title; $('backup-text').textContent = text; $('backup-go').firstChild.textContent = go; $('backup').showModal();
  }
  let timer = 0; const soon = () => { clearTimeout(timer); timer = setTimeout(check, 1200); };
  $('backup-go').addEventListener('click', () => { $('backup').close(); Vault.backup(); }); $('backup-no').addEventListener('click', () => $('backup').close());
  return { soon, check, reason };
})();
Backup.soon();
