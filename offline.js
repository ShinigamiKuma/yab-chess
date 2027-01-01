// The copy for offline play. On the website the menu offers the download. The downloaded copy looks for a newer version instead,
// only when asked: a page opened from a folder cannot replace its own files, so it hands over the new zip.
const Offline = (() => {
  const $ = id => document.getElementById(id);
  const VERSION = '2027-01-01 11:30'; // release.mjs writes the date and time here.
  const SITE = 'https://shinigamikuma.github.io/yab-chess/';
  const GIVE = ''; // The owner's own donation page, https only. Empty hides every support button.
  const local = location.protocol === 'file:';
  const day = v => v.slice(0, 10);
  // What to say about the version online. No page access, so a test can call it.
  const verdict = (mine, theirs) => !theirs ? 'unknown' : theirs > mine ? 'new' : 'same';
  async function check() {
    const say = $('update-say'), go = $('update-check'); go.disabled = true; say.textContent = 'Looking...'; let theirs = '';
    try { const r = await fetch(SITE + 'offline.js', { cache: 'no-store', signal: AbortSignal.timeout(10000) }); if (r.ok) theirs = (await r.text()).match(/VERSION = '(\d{4}-\d\d-\d\d \d\d:\d\d)'/)?.[1] || ''; } catch { /* No internet. */ }
    const v = verdict(VERSION, theirs); go.disabled = false;
    say.textContent = v === 'new' ? `There is a new version from ${day(theirs)}. Yours is from ${day(VERSION)}.` : v === 'same' ? 'You have the newest version.' : 'Could not look. Check your internet and try again.';
    $('update-steps').hidden = $('download-go').hidden = v !== 'new'; if (v === 'new') $('download-go').focus();
  }
  const open = () => { if (local) { $('update-say').textContent = VERSION === 'test' ? 'This is a test copy.' : `Your version is from ${day(VERSION)}.`; $('update-steps').hidden = $('download-go').hidden = true; } $('download').showModal(); };
  $('go-download').hidden = false; $('go-download').addEventListener('click', open);
  $('download-new').hidden = local; $('download-old').hidden = !local;
  if (local) { $('go-download').firstChild.textContent = 'Update'; $('go-download').lastChild.textContent = 'New version'; $('download-title').textContent = 'Update the game'; $('download-go').firstChild.textContent = 'Download the new version'; }
  $('update-check').addEventListener('click', check); $('download-no').addEventListener('click', () => $('download').close());
  $('download-save').addEventListener('click', () => { $('download').close(); Vault.backup(); });
  const give = link => { for (const e of document.querySelectorAll('.give')) { e.hidden = !/^https:\/\//.test(link); const a = e.matches('a') ? e : e.querySelector('a'); if (!e.hidden) a.href = link; } };
  give(GIVE);
  return { check, verdict, give, version: VERSION };
})();
