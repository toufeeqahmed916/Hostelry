import { useEffect, useRef } from 'react';

// Keeps a half-filled form on the phone while it is being typed, so a
// power cut, closed app or lost signal never loses it. Cleared after a
// successful save (and on sign out).

const PREFIX = 'hostelry_draft:';

export const loadDraft = <T,>(key: string): T | null => {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const { at, value } = JSON.parse(raw) as { at: number; value: T };
    if (Date.now() - at > 3 * 24 * 60 * 60 * 1000) return null; // older than 3 days: start fresh
    return value;
  } catch {
    return null;
  }
};

export const clearDraft = (key: string) => {
  try { localStorage.removeItem(PREFIX + key); } catch { /* ignore */ }
};

// Saves `value` (debounced) while `active` is true.
export function useDraft<T>(key: string, value: T, active: boolean) {
  const timer = useRef<number>();
  useEffect(() => {
    if (!active) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      try { localStorage.setItem(PREFIX + key, JSON.stringify({ at: Date.now(), value })); } catch { /* storage full */ }
    }, 400);
    return () => window.clearTimeout(timer.current);
  }, [key, value, active]);
}
