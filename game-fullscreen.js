(() => {
  const button = document.getElementById('fullscreen');
  const status = document.getElementById('fullscreen-status');
  const target = document.body;
  if (!document.fullscreenEnabled || !target.requestFullscreen || !document.exitFullscreen) {
    status.textContent = 'Fullscreen is not supported in this browser.';
    button.title = status.textContent;
    return;
  }

  function sync() {
    const active = document.fullscreenElement === target;
    const label = active ? 'Exit fullscreen' : 'Fullscreen';
    button.setAttribute('aria-pressed', String(active));
    button.setAttribute('aria-label', label);
    button.title = `${label} (F)`;
  }

  async function toggle() {
    status.textContent = '';
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await target.requestFullscreen();
    } catch (error) {
      console.warn('Could not toggle fullscreen:', error);
      status.textContent = 'Could not change fullscreen mode. Try again using the fullscreen button.';
    }
  }

  document.addEventListener('fullscreenchange', sync);
  button.addEventListener('click', toggle);
  window.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.repeat || event.isComposing ||
        event.ctrlKey || event.altKey || event.metaKey || event.key.toLowerCase() !== 'f') return;
    if (event.target instanceof HTMLElement &&
        (event.target.isContentEditable || event.target.closest('input, textarea, select'))) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    toggle();
  }, true);
  button.disabled = false;
  sync();
})();
