import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import EmptyState from '../../components/ui/EmptyState';
import { listRequests, type AccessRequest } from '../../lib/admin';
import { formatPhone } from '../../domain/validation';
import { formatDate, formatPKR } from '../../utils/format';
import RequestDetail from './RequestDetail';

const FILTERS = ['pending', 'approved', 'rejected'] as const;

export default function RequestsTab() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<AccessRequest['status']>('pending');
  const [open, setOpen] = useState<AccessRequest | null>(null);
  const q = useQuery({ queryKey: ['admin-requests', status], queryFn: () => listRequests(status) });

  return (
    <div className="space-y-md">
      <div className="flex gap-2">
        {FILTERS.map((s) => (
          <button
            key={s}
            onClick={() => setStatus(s)}
            aria-pressed={s === status}
            className={`px-4 py-1.5 rounded-full text-body-sm font-semibold ${s === status ? 'bg-primary text-on-primary' : 'bg-surface-container'}`}
          >
            {t(`admin.status.${s}`)}
          </button>
        ))}
      </div>

      {q.isLoading ? (
        <p className="text-body-sm text-on-surface-variant">{t('common.loading')}</p>
      ) : q.isError ? (
        <p className="text-body-sm text-error">{t('admin.loadFailed')}</p>
      ) : !q.data?.length ? (
        <EmptyState icon="inbox" title={t('admin.noRequests')} />
      ) : (
        <ul className="bg-surface-card rounded-2xl custom-shadow divide-y divide-border-subtle overflow-hidden">
          {q.data.map((r) => (
            <li key={r.id}>
              <button onClick={() => setOpen(r)} className="w-full text-start px-md py-3 hover:bg-surface-container-low grid grid-cols-[1fr_auto] gap-x-3">
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="font-semibold text-body-sm truncate">{r.hostelNames[0]}</span>
                    {r.kind === 'renewal' && <span className="text-[11px] px-2 py-0.5 rounded-full bg-tint-purple">{t('admin.renewal')}</span>}
                  </span>
                  <span className="block text-xs text-on-surface-variant truncate">
                    {r.ownerName} · {formatPhone(r.whatsapp)} · {r.city}
                  </span>
                </span>
                <span className="text-end">
                  <span className="block text-body-sm font-semibold">{r.amount != null ? formatPKR(r.amount) : '-'}</span>
                  <span className="block text-xs text-on-surface-variant">{formatDate(r.createdAt)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <RequestDetail request={open} onClose={() => setOpen(null)} />
    </div>
  );
}
