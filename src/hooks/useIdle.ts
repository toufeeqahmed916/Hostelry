import { useEffect, useState } from 'react';

const EVENTS = ['pointerdown', 'touchstart', 'keydown', 'scroll', 'wheel'] as const;

// True after `ms` milliseconds with no tap, scroll or key press anywhere on the page.
// `resetKey` (e.g. the current route) wakes it up again when it changes.
export function useIdle(ms: number, resetKey?: unknown): boolean {
  const [idle, setIdle] = useState(false);

  useEffect(() => {
    let timer = window.setTimeout(() => setIdle(true), ms);
    const wake = () => {
      setIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdle(true), ms);
    };
    // Capture phase so scrolling inside lists and modals also counts.
    EVENTS.forEach((e) => window.addEventListener(e, wake, { passive: true, capture: true }));
    setIdle(false);
    return () => {
      window.clearTimeout(timer);
      EVENTS.forEach((e) => window.removeEventListener(e, wake, { capture: true }));
    };
  }, [ms, resetKey]);

  return idle;
}
