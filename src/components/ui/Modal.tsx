import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

export default function Modal({
  open, onClose, title, children,
}: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const { t } = useTranslation();
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-end md:items-center justify-center bg-black/40 p-0 md:p-md" onClick={onClose}>
      <div
        className="bg-surface-card w-full md:max-w-lg md:rounded-xl rounded-t-2xl max-h-[90vh] overflow-y-auto custom-shadow"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-lg py-md border-b border-border-subtle sticky top-0 bg-surface-card">
          <h3 className="font-headline-sm text-headline-sm">{title}</h3>
          <button onClick={onClose} aria-label={t('common.close')} className="p-1 rounded-full hover:bg-surface-container">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>
        <div className="p-lg">{children}</div>
      </div>
    </div>
  );
}
