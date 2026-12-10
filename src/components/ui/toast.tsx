import { useEffect, useState } from 'react';
import i18n from '../../i18n';

// ============================================================
// Tiny toast system. Call `toast.success('Saved')` / `toast.error(...)`
// from anywhere (components, React Query callbacks). <Toaster /> is
// mounted once in main.tsx.
// ============================================================

type Tone = 'success' | 'error' | 'info';
interface ToastItem {
  id: number;
  tone: Tone;
  message: string;
}

let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<(items: ToastItem[]) => void>();
const emit = () => listeners.forEach((l) => l(items));

const show = (tone: Tone, message: string, ms = tone === 'error' ? 5000 : 2500) => {
  const id = nextId++;
  items = [...items.slice(-2), { id, tone, message }]; // at most 3 on screen
  emit();
  window.setTimeout(() => dismiss(id), ms);
};

const dismiss = (id: number) => {
  items = items.filter((t) => t.id !== id);
  emit();
};

export const toast = {
  success: (message: string) => show('success', message),
  error: (message: string) => show('error', message),
  info: (message: string) => show('info', message),
};

// Turns raw errors into simple English. Weak signal is common, so network
// failures get their own clear message.
export const friendlyError = (err: unknown): string => {
  if (err instanceof Error && (err as { userFacing?: boolean }).userFacing) return err.message;
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const m = msg.toLowerCase();
  if (!navigator.onLine || m.includes('failed to fetch') || m.includes('network') || m.includes('load failed'))
    return i18n.t('errors.offline');
  if (m.includes('hostelry_read_only')) return i18n.t('errors.readOnly');
  if (m.includes('hostelry_plan_beds')) return i18n.t('errors.planBeds');
  if (m.includes('hostelry_plan_hostels')) return i18n.t('errors.planHostels');
  if (m.includes('duplicate key')) return i18n.t('errors.duplicate');
  if (m.includes('violates foreign key')) return i18n.t('errors.linked');
  if (m.includes('permission denied') || m.includes('row-level security')) return i18n.t('errors.permission');
  if (m.includes('jwt') || m.includes('not authenticated')) return i18n.t('errors.sessionEnded');
  return i18n.t('errors.generic');
};

const toneClass: Record<Tone, string> = {
  success: 'bg-primary text-on-primary',
  error: 'bg-error text-on-error',
  info: 'bg-inverse-surface text-inverse-on-surface',
};
const toneIcon: Record<Tone, string> = { success: 'check_circle', error: 'error', info: 'info' };

export function Toaster() {
  const [list, setList] = useState<ToastItem[]>(items);
  useEffect(() => {
    listeners.add(setList);
    return () => {
      listeners.delete(setList);
    };
  }, []);

  return (
    <div
      aria-live="polite"
      className="fixed z-[200] inset-x-0 bottom-20 md:bottom-6 flex flex-col items-center gap-2 px-4 pointer-events-none"
    >
      {list.map((t) => (
        <div
          key={t.id}
          role={t.tone === 'error' ? 'alert' : 'status'}
          className={`pointer-events-auto max-w-md w-full md:w-auto rounded-xl px-4 py-3 custom-shadow flex items-center gap-2 text-body-sm ${toneClass[t.tone]}`}
        >
          <span className="material-symbols-outlined" style={{ fontSize: 20 }}>{toneIcon[t.tone]}</span>
          <span className="flex-1">{t.message}</span>
          <button onClick={() => dismiss(t.id)} aria-label={i18n.t('common.dismiss')} className="opacity-70 hover:opacity-100">
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>close</span>
          </button>
        </div>
      ))}
    </div>
  );
}
