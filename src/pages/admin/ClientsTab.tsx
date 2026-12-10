import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import EmptyState from '../../components/ui/EmptyState';
import { inputClass } from '../../components/ui/Field';
import { listOrganizations, type OrgRow } from '../../lib/admin';
import { formatDate } from '../../utils/format';
import ClientDetail from './ClientDetail';

// Days until the plan ends (negative = already ended).
export const daysLeft = (iso: string | null): number | null =>
  iso ? Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000) : null;

export function StatusBadge({ o }: { o: OrgRow }) {
  const { t } = useTranslation();
  const d = daysLeft(o.planExpiresAt);
  let key: string = o.status;
  if (o.status === 'active' && d !== null) key = d < -7 ? 'read_only' : d < 0 ? 'grace' : d <= 7 ? 'expiring' : 'active';
  const tone: Record<string, string> = {
    active: 'bg-tint-green text-success-green',
    expiring: 'bg-pending-amber/15 text-pending-amber',
    grace: 'bg-pending-amber/15 text-pending-amber',
    read_only: 'bg-tint-red text-error',
    suspended: 'bg-tint-red text-error',
    pending: 'bg-surface-container text-on-surface-variant',
  };
  return <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${tone[key] ?? tone.pending}`}>{t(`admin.orgStatus.${key}`)}</span>;
}

export default function ClientsTab() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['admin-orgs'], queryFn: listOrganizations });

  const list = useMemo(() => {
    const s = search.trim().toLowerCase();
    const all = q.data ?? [];
    return s
      ? all.filter((o) => [o.name, o.displayName, o.slug, o.ownerEmail, o.ownerPhone].some((v) => v?.toLowerCase().includes(s)))
      : all;
  }, [q.data, search]);
  const open = q.data?.find((o) => o.id === openId) ?? null;

  return (
    <div className="space-y-md">
      <input className={inputClass} placeholder={t('admin.searchClients')} value={search} onChange={(e) => setSearch(e.target.value)} />
      {q.isLoading ? (
        <p className="text-body-sm text-on-surface-variant">{t('common.loading')}</p>
      ) : q.isError ? (
        <p className="text-body-sm text-error">{t('admin.loadFailed')}</p>
      ) : !list.length ? (
        <EmptyState icon="apartment" title={t('admin.noClients')} />
      ) : (
        <ul className="bg-surface-card rounded-2xl custom-shadow divide-y divide-border-subtle overflow-hidden">
          {list.map((o) => (
            <li key={o.id}>
              <button onClick={() => setOpenId(o.id)} className="w-full text-start px-md py-3 hover:bg-surface-container-low grid grid-cols-[auto_1fr_auto] gap-x-3 items-center">
                {o.logoUrl ? (
                  <img src={o.logoUrl} alt="" className="w-9 h-9 rounded-lg object-cover" />
                ) : (
                  <span className="w-9 h-9 rounded-lg flex items-center justify-center text-white font-bold" style={{ background: o.primaryColor || '#111827' }}>
                    {(o.displayName || o.name).slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="font-semibold text-body-sm truncate">{o.displayName || o.name}</span>
                    <StatusBadge o={o} />
                  </span>
                  <span className="block text-xs text-on-surface-variant truncate" dir="ltr">{o.ownerEmail ?? '-'}</span>
                </span>
                <span className="text-end text-xs text-on-surface-variant">
                  <span className="block font-semibold text-on-surface">{o.plan ?? t('admin.noPlan')}</span>
                  {o.planExpiresAt ? formatDate(o.planExpiresAt) : '-'}
                  <span className="block">{t('admin.sizeShort', { hostels: o.hostels, beds: o.beds, tenants: o.tenants })}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <ClientDetail org={open} onClose={() => setOpenId(null)} />
    </div>
  );
}
