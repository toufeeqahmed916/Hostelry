import { useEffect, useState } from 'react';
import { onlineManager, useIsMutating } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

// Shows when there is no internet: saved data is on screen and any saves
// made now are waiting to be sent. Disappears by itself when back online.
export default function OfflineBanner() {
  const { t } = useTranslation();
  const [online, setOnline] = useState(onlineManager.isOnline());
  const waiting = useIsMutating({ predicate: (m) => m.state.isPaused });

  useEffect(() => onlineManager.subscribe(setOnline), []);

  if (online && waiting === 0) return null;
  return (
    <div
      role="status"
      className="fixed top-2 inset-x-0 z-[90] flex justify-center px-3 pointer-events-none"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="pointer-events-auto max-w-md w-full bg-inverse-surface text-inverse-on-surface rounded-2xl px-4 py-2.5 text-xs flex items-center gap-2 custom-shadow">
        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>{online ? 'sync' : 'cloud_off'}</span>
        <span className="flex-1">
          {!online ? t('offline.noInternet') : null}
          {waiting > 0 ? ` ${t('offline.waiting', { count: waiting })}` : ''}
        </span>
      </div>
    </div>
  );
}
