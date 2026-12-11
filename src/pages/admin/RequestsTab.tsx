import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { Chips, ListCard } from '../../components/ui/kit';
import { listRequests, type AccessRequest } from '../../lib/admin';
import { formatPhone } from '../../domain/validation';
import { formatDate, formatPKR } from '../../utils/format';
import RequestDetail from './RequestDetail';

const FILTERS = ['pending', 'approved', 'rejected'] as const;

// Get access and renewal requests. Tap one to see the payment proof and approve.
export default function RequestsTab() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<AccessRequest['status']>('pending');
  const [open, setOpen] = useState<AccessRequest | null>(null);
  const q = useQuery({ queryKey: ['admin-requests', status], queryFn: () => listRequests(status) });

  return (
    <div className="space-y-md">
      <Chips
        value={status}
        onChange={setStatus}
        options={FILTERS.map((s) => ({ key: s, label: t(`admin.status.${s}`), count: s === status ? q.data?.length : undefined }))}
      />

      {q.isLoading ? (
        <SkeletonList rows={3} />
      ) : q.isError ? (
        <p className="text-body-sm text-error">{t('admin.loadFailed')}</p>
      ) : !q.data?.length ? (
        <EmptyState icon="inbox" title={t('admin.noRequests')} />
      ) : (
        <ListCard>
          {q.data.map((r) => (
            <button key={r.id} onClick={() => setOpen(r)} className="w-full text-start px-md py-3 hover:bg-surface-container-low flex items-center gap-3">
              <span className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${r.kind === 'renewal' ? 'bg-tint-purple text-accent-purple' : 'bg-orange-500/10 text-orange-600'}`}>
                <span className="material-symbols-outlined" style={{ fontSize: 22 }}>{r.kind === 'renewal' ? 'autorenew' : 'storefront'}</span>
              </span>
              <span className="flex-1 min-w-0">
                <span className="flex items-center gap-2 min-w-0">
                  <span className="font-bold text-body-sm truncate">{r.hostelNames[0]}</span>
                  {r.kind === 'renewal' && <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-tint-purple shrink-0">{t('admin.renewal')}</span>}
                </span>
                <span className="block text-xs text-on-surface-variant truncate">{r.ownerName} · {r.city}</span>
                <span className="block text-[11px] text-on-surface-variant truncate" dir="ltr">{formatPhone(r.whatsapp)}</span>
              </span>
              <span className="text-end shrink-0">
                <span className="block text-body-sm font-bold">{r.amount != null ? formatPKR(r.amount) : '-'}</span>
                <span className="block text-[11px] text-on-surface-variant">{formatDate(r.createdAt)}</span>
              </span>
            </button>
          ))}
        </ListCard>
      )}
      <RequestDetail request={open} onClose={() => setOpen(null)} />
    </div>
  );
}
