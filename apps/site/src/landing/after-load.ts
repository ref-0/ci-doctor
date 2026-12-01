/** How long, at most, `afterLoad` waits for an idle moment once the page has loaded, in milliseconds. */
const idleAtMost = 2000;

/**
 * Runs `run` once the page has loaded and then the browser is idle, so what it fetches, as the
 * workshop's three.js does, waits behind the page's first paint and hydration: at the window's
 * load, then at the browser's next idle moment, or `idleAtMost` after load if none comes, or, where
 * there's no idle callback, a moment after load. The function it returns calls it off.
 */
export const afterLoad = (run: () => void): (() => void) => {
  let callOff: (() => void) | undefined;
  const loaded = () => {
    if ('requestIdleCallback' in window) {
      const idle = requestIdleCallback(run, { timeout: idleAtMost });
      callOff = () => cancelIdleCallback(idle);
    } else {
      const soon = setTimeout(run, 50);
      callOff = () => clearTimeout(soon);
    }
  };
  if (document.readyState === 'complete') loaded();
  else window.addEventListener('load', loaded, { once: true });

  return () => {
    window.removeEventListener('load', loaded);
    callOff?.();
  };
};
