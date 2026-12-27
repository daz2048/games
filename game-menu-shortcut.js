(() => {
  const menu = document.querySelector('a[aria-keyshortcuts="H"]');
  if (!menu) return;

  window.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.repeat || event.isComposing ||
        event.ctrlKey || event.altKey || event.metaKey ||
        (event.code !== 'KeyH' && event.key.toLowerCase() !== 'h')) return;
    if (event.target instanceof HTMLElement &&
        (event.target.isContentEditable || event.target.closest('input, textarea, select'))) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    menu.click();
  }, true);
})();
