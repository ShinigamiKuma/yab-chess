// Full screen buttons: one tap fills the whole screen and hides the browser's address bar.
// They sit in the Pause menu and on the title screen, so they never cover the fight controls.
// It works where the browser allows it (Firefox, Chrome, Edge, on desktop and Android). On iPhone Safari it is hidden:
// use Share, then Add to Home Screen, and the game opens without the browser bar.
const FullScreen = (() => {
  const root = document.documentElement;
  const buttons = [...document.querySelectorAll('[data-fullscreen]')];
  const supported = !!root.requestFullscreen && document.fullscreenEnabled !== false;
  const full = () => !!document.fullscreenElement;
  function paint() { for (const b of buttons) { b.textContent = full() ? 'Exit full screen' : 'Full screen'; } }
  function toggle() {
    if (full()) { document.exitFullscreen?.().catch(() => {}); return; }
    // The request must come from this tap. Some browsers refuse it, and then nothing changes.
    root.requestFullscreen().then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
  }
  for (const b of buttons) { b.addEventListener('click', toggle); if (!supported) b.hidden = true; }
  document.addEventListener('fullscreenchange', paint);
  paint();
  return { toggle, get full() { return full(); }, get shown() { return buttons.some(b => !b.hidden); } };
})();
