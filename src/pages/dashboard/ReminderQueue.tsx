import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from '../../components/ui/Modal';
import { useReminders } from '../../hooks/useReminders';
import type { DueItem } from '../../domain/collection';
import { formatPKR } from '../../utils/format';

// Bulk reminders: opens each tenant's WhatsApp chat one by one with the
// message ready. WhatsApp doesn't allow sending to many people at once from
// a link, so the owner just taps Send in WhatsApp and comes back for the next.
export default function ReminderQueue({ items, open, onClose }: { items: DueItem[]; open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const reminders = useReminders();
  const [index, setIndex] = useState(0);
  const [sent, setSent] = useState<Set<string>>(new Set());

  const close = () => {
    onClose();
    setIndex(0);
    setSent(new Set());
  };

  const done = index >= items.length;
  const item = items[index];
  const args = item ? { student: item.student, amount: item.outstanding, month: item.month, year: item.year } : null;
  const link = args ? reminders.link(args) : null;
  const preview = args ? reminders.message(args) : '';

  const openChat = () => {
    if (!item) return;
    setSent((s) => new Set(s).add(item.student.id));
    // Give the link time to open before the screen moves to the next tenant.
    window.setTimeout(() => setIndex((i) => i + 1), 400);
  };

  return (
    <Modal open={open} onClose={close} title={t('dues.queueTitle')}>
      <div className="h-1.5 rounded-full bg-surface-container overflow-hidden mb-4">
        <div className="h-full bg-success-green transition-all" style={{ width: `${(Math.min(index, items.length) / Math.max(1, items.length)) * 100}%` }} />
      </div>

      {done ? (
        <div className="text-center py-md">
          <span className="material-symbols-outlined text-success-green" style={{ fontSize: 48 }}>task_alt</span>
          <p className="font-headline-sm text-headline-sm mt-2">{t('dues.queueDone')}</p>
          <p className="text-body-sm text-on-surface-variant mt-1">{t('dues.queueSent', { count: sent.size })}</p>
          <button onClick={close} className="w-full mt-lg py-3 bg-primary text-on-primary rounded-full font-label-md text-label-md">
            {t('common.done')}
          </button>
        </div>
      ) : (
        <>
          <p className="text-xs text-on-surface-variant">{t('dues.queueProgress', { current: index + 1, total: items.length })}</p>
          <div className="flex items-baseline justify-between mt-1">
            <p className="font-headline-sm text-headline-sm truncate">{item.student.name}</p>
            <p className="font-bold">{formatPKR(item.outstanding)}</p>
          </div>

          <pre className="mt-3 whitespace-pre-wrap font-[inherit] text-body-sm bg-surface-container-low rounded-xl p-3 max-h-56 overflow-y-auto" dir="auto">
            {preview}
          </pre>

          {link ? (
            <a
              href={link}
              target="_blank"
              rel="noreferrer"
              onClick={openChat}
              className="w-full mt-4 py-3 rounded-full bg-success-green text-on-chrome font-label-md text-label-md flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>chat</span>
              {t('dues.openWhatsApp')}
            </a>
          ) : (
            <p className="mt-4 text-body-sm text-error text-center">{t('dues.noPhone')}</p>
          )}

          <div className="flex gap-2 mt-2">
            <button
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              disabled={index === 0}
              className="flex-1 py-3 rounded-full bg-surface-container font-label-md text-label-md disabled:opacity-40"
            >
              {t('dues.previous')}
            </button>
            <button onClick={() => setIndex((i) => i + 1)} className="flex-1 py-3 rounded-full bg-surface-container font-label-md text-label-md">
              {t('dues.skip')}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
