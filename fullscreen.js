// A Full screen button: one tap fills the whole screen and hides the browser's address bar.
// It works where the browser allows it (Firefox, Chrome, Edge, on desktop and Android). On iPhone Safari it is hidden:
// use Share, then Add to Home Screen, and the game opens without the browser bar.
const FullScreen = (() => {
  const root = document.documentElement;
  const button = document.createElement('button');
  button.type = 'button'; button.id = 'fullscreen';
  Object.assign(button.style, { position: 'fixed', top: '10px', right: '10px', zIndex: '60', padding: '.35rem .7rem', borderRadius: '.5rem', border: '2px solid #ffce5a', background: '#140d1aee', color: '#fff3c4', font: '700 .85rem system-ui, sans-serif', cursor: 'pointer' });
  const supported = !!root.requestFullscreen && document.fullscreenEnabled !== false;
  const full = () => !!document.fullscreenElement;
  function paint() { button.textContent = full() ? 'Exit full screen' : 'Full screen'; button.setAttribute('aria-pressed', String(full())); }
  function toggle() {
    if (full()) { document.exitFullscreen?.().catch(() => {}); return; }
    // The request must come from this tap. Some browsers refuse it, and then nothing changes.
    root.requestFullscreen().then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
  }
  button.addEventListener('click', toggle);
  document.addEventListener('fullscreenchange', paint);
  paint();
  if (!supported) button.hidden = true;
  document.body.append(button);
  return { toggle, get full() { return full(); }, get shown() { return !button.hidden; } };
})();
