import { createPortal } from 'react-dom';
import { createContext, ReactNode, useCallback, useContext, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

// ============================================================
// Promise-based confirm dialog that replaces window.confirm().
//   const confirm = useConfirm();
//   if (await confirm({ title: 'Delete room?', danger: true })) ...
// ============================================================

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean; // red button for deletes and other destructive actions
}

type ConfirmFn = (opts: ConfirmOptions) => Promise<boolean>;
const ConfirmContext = createContext<ConfirmFn | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((o) => {
    setOpts(o);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const close = (result: boolean) => {
    resolver.current?.(result);
    resolver.current = null;
    setOpts(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {opts && createPortal(
        <div
          className="fixed inset-0 z-[150] flex items-end md:items-center justify-center bg-black/40 p-0 md:p-md"
          onClick={() => close(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            className="bg-surface-card w-full md:max-w-sm md:rounded-xl rounded-t-2xl p-lg custom-shadow"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="confirm-title" className="font-headline-sm text-headline-sm">{opts.title}</h3>
            {opts.message && <p className="text-body-sm text-on-surface-variant mt-2">{opts.message}</p>}
            <div className="flex gap-2 mt-lg">
              <button
                autoFocus
                onClick={() => close(false)}
                className="flex-1 py-3 rounded-full bg-surface-container font-label-md text-label-md"
              >
                {opts.cancelLabel ?? t('common.cancel')}
              </button>
              <button
                onClick={() => close(true)}
                className={`flex-1 py-3 rounded-full font-label-md text-label-md ${opts.danger ? 'bg-error text-on-error' : 'bg-primary text-on-primary'}`}
              >
                {opts.confirmLabel ?? (opts.danger ? t('common.delete') : t('common.confirm'))}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </ConfirmContext.Provider>
  );
}

export const useConfirm = (): ConfirmFn => {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used inside ConfirmProvider');
  return ctx;
};
