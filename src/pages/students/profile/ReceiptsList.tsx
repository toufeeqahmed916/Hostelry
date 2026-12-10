import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getStudentReceipts } from '../../../lib/receipts';
import { showReceipt } from '../../receipts/ReceiptHost';
import { formatDate, formatPKR } from '../../../utils/format';

const ICON = { rent: 'receipt_long', advance: 'event_available', deposit: 'savings', settlement: 'logout' } as const;

// Every receipt given to this tenant. Tap one to see it or send it again.
export default function ReceiptsList({ studentId }: { studentId: string }) {
  const { t } = useTranslation();
  const q = useQuery({ queryKey: ['receipts', studentId], queryFn: () => getStudentReceipts(studentId) });
  const list = q.data ?? [];
  if (list.length === 0) return null;

  return (
    <section>
      <p className="font-headline-sm text-headline-sm mb-3">{t('receipt.listTitle')}</p>
      <div className="bg-surface-card rounded-xl custom-shadow divide-y divide-border-subtle overflow-hidden">
        {list.map((r) => (
          <button key={r.id} onClick={() => showReceipt(r)} className="w-full flex items-center gap-3 p-md text-start hover:bg-surface-container-low">
            <div className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>{ICON[r.kind]}</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-body-sm font-semibold" dir="ltr">{r.number}</p>
              <p className="text-xs text-on-surface-variant">{[t(`receipt.kinds.${r.kind}`), formatDate(r.paidDate)].join(' · ')}</p>
            </div>
            <span className="text-body-sm font-semibold">{formatPKR(r.amount)}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
