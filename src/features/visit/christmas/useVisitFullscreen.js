import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// The touch tour already fills the tab at startup. Only a user gesture can
// promote it to the browser's native fullscreen layer.
export function useVisitFullscreen(page, touch) {
  const [fullscreen, setFullscreen] = useState(touch ? 'viewport' : null);
  const [unavailable, setUnavailable] = useState(false);
  const pending = useRef(false);
  // This belongs to the visit, not to a joystick which may be remounted
  // after an inspection, a change of mode or a new viewpoint.
  const autoAttempted = useRef(false);
  const native = Boolean(document.fullscreenEnabled && document.documentElement.requestFullscreen);
  const immersive = touch && Boolean(fullscreen);
  const exitControl = fullscreen === 'native' || (fullscreen === 'viewport' && !(touch && native));

  // Let Chrome use the strip beside a display cutout. The HUD uses
  // safe-area-inset-* while the scene itself extends to the screen edge.
  useLayoutEffect(() => {
    if (!immersive) return;
    const meta = document.querySelector('meta[name="viewport"]');
    if (!meta) return;
    const original = meta.content;
    const fields = original.split(',').filter(field => !/^\s*viewport-fit\s*=/i.test(field));
    meta.content = [...fields, ' viewport-fit=cover'].join(',');
    return () => { meta.content = original; };
  }, [immersive]);

  useEffect(() => {
    function sync() {
      const active = page.current && document.fullscreenElement === page.current;
      if (active) autoAttempted.current = true;
      setFullscreen(previous => {
        if (active) return 'native';
        if (previous !== 'native') return previous;
        return touch ? 'viewport' : null;
      });
    }
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, [page, touch]);

  useEffect(() => {
    if (fullscreen !== 'viewport') return;
    function exitOnEscape(event) {
      // The benchmark handles Escape while it owns the tour canvas.
      if (page.current?.hasAttribute('data-benchmark')) return;
      if (event.key === 'Escape' && !event.defaultPrevented && !page.current?.querySelector('dialog[open]')) {
        event.preventDefault();
        setFullscreen(null);
      }
    }
    document.addEventListener('keydown', exitOnEscape);
    return () => document.removeEventListener('keydown', exitOnEscape);
  }, [fullscreen, page]);

  useEffect(() => {
    if (!unavailable) return;
    const timeout = window.setTimeout(() => setUnavailable(false), 4000);
    return () => window.clearTimeout(timeout);
  }, [unavailable]);

  async function toggleFullscreen() {
    const element = page.current;
    if (!element || pending.current) return;
    autoAttempted.current = true;
    const exiting = document.fullscreenElement === element;
    if (!exiting && (!native || (!touch && fullscreen === 'viewport'))) {
      setFullscreen(fullscreen ? null : 'viewport');
      return;
    }
    pending.current = true;
    setUnavailable(false);
    try {
      if (exiting) await document.exitFullscreen();
      else if (touch) await element.requestFullscreen({ navigationUI: 'hide' });
      else await element.requestFullscreen();
    } catch {
      if (!exiting && element.isConnected) {
        setFullscreen('viewport');
        setUnavailable(touch);
      }
    } finally {
      pending.current = false;
    }
  }

  function onJoystickGesture() {
    if (!touch || !native || fullscreen !== 'viewport' || autoAttempted.current || document.fullscreenElement) return;
    // Stay in the trusted event handler. Don't retry a denied request or
    // override an explicit exit. The toolbar remains available either way.
    void toggleFullscreen();
  }

  return {
    fullscreen, toggleFullscreen, onJoystickGesture, exitControl, unavailable,
    showPage: touch && native && fullscreen === 'viewport' ? () => setFullscreen(null) : null,
  };
}
