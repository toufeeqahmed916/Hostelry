import { useEffect, useState } from 'react';

// Chrome / Android "Install app" prompt. The browser fires
// beforeinstallprompt once the app can be installed; we keep it so a
// button can show it later. iPhone has no prompt: use Share > Add to Home Screen.
interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let saved: InstallEvent | null = null;
const listeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    saved = e as InstallEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener('appinstalled', () => {
    saved = null;
    listeners.forEach((l) => l());
  });
}

export function useInstallPrompt() {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);
  return {
    canInstall: !!saved,
    prompt: async () => {
      if (!saved) return;
      await saved.prompt();
      await saved.userChoice.catch(() => undefined);
      saved = null;
      listeners.forEach((l) => l());
    },
  };
}
