import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { Chips, ListCard } from '../../components/ui/kit';
import { SearchBox } from '../../components/layout/Topbar';
import { listOrganizations, type OrgRow } from '../../lib/admin';
import { formatDate } from '../../utils/format';
import ClientDetail from './ClientDetail';

// Days until the plan ends (negative = already ended).
export const daysLeft = (iso: string | null): number | null =>
  iso ? Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000) : null;

// What the client's access looks like today, taking the end date into account.
export const statusKey = (o: OrgRow): string => {
  const d = daysLeft(o.planExpiresAt);
  if (o.status === 'active' && d !== null) return d < -7 ? 'read_only' : d < 0 ? 'grace' : d <= 7 ? 'expiring' : 'active';
  return o.status;
};

const TONE: Record<string, string> = {
  active: 'bg-tint-green text-success-green',
  expiring: 'bg-pending-amber/15 text-pending-amber',
  grace: 'bg-pending-amber/15 text-pending-amber',
  read_only: 'bg-tint-red text-error',
  suspended: 'bg-tint-red text-error',
  pending: 'bg-surface-container text-on-surface-variant',
};

export function StatusBadge({ o }: { o: OrgRow }) {
  const { t } = useTranslation();
  const key = statusKey(o);
  return <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${TONE[key] ?? TONE.pending}`}>{t(`admin.orgStatus.${key}`)}</span>;
}

type Filter = 'all' | 'active' | 'attention';
const needsLook = (o: OrgRow) => ['expiring', 'grace', 'read_only', 'suspended'].includes(statusKey(o));

export default function ClientsTab() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['admin-orgs'], queryFn: listOrganizations });
  const all = q.data ?? [];

  const list = useMemo(() => {
    const s = search.trim().toLowerCase();
    return all
      .filter((o) => filter === 'all' || (filter === 'attention' ? needsLook(o) : statusKey(o) === 'active'))
      .filter((o) => !s || [o.name, o.displayName, o.slug, o.ownerEmail, o.ownerPhone].some((v) => v?.toLowerCase().includes(s)));
  }, [all, search, filter]);
  const open = all.find((o) => o.id === openId) ?? null;

  return (
    <div className="space-y-md">
      <SearchBox value={search} onChange={setSearch} placeholder={t('admin.searchClients')} />
      <Chips
        value={filter}
        onChange={setFilter}
        options={[
          { key: 'all', label: t('common.all'), count: all.length },
          { key: 'active', label: t('admin.orgStatus.active'), count: all.filter((o) => statusKey(o) === 'active').length },
          { key: 'attention', label: t('admin.summary.attention'), count: all.filter(needsLook).length },
        ]}
      />
      {q.isLoading ? (
        <SkeletonList rows={4} />
      ) : q.isError ? (
        <p className="text-body-sm text-error">{t('admin.loadFailed')}</p>
      ) : !list.length ? (
        <EmptyState icon="apartment" title={t('admin.noClients')} />
      ) : (
        <ListCard>
          {list.map((o) => (
            <button key={o.id} onClick={() => setOpenId(o.id)} className="w-full text-start px-md py-3 hover:bg-surface-container-low flex items-center gap-3">
              {o.logoUrl ? (
                <img src={o.logoUrl} alt="" className="w-11 h-11 rounded-2xl object-cover shrink-0" />
              ) : (
                <span className="w-11 h-11 rounded-2xl flex items-center justify-center text-white font-bold shrink-0" style={{ background: o.primaryColor || '#111827' }}>
                  {(o.displayName || o.name).slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="flex-1 min-w-0">
                <span className="flex items-center gap-2 min-w-0">
                  <span className="font-bold text-body-sm truncate">{o.displayName || o.name}</span>
                  <StatusBadge o={o} />
                </span>
                <span className="block text-xs text-on-surface-variant truncate" dir="ltr">{o.ownerEmail ?? '-'}</span>
                <span className="block text-[11px] text-on-surface-variant truncate">{t('admin.sizeShort', { hostels: o.hostels, beds: o.beds, tenants: o.tenants })}</span>
              </span>
              <span className="text-end text-xs text-on-surface-variant shrink-0">
                <span className="block font-semibold text-on-surface">{o.plan ?? t('admin.noPlan')}</span>
                {o.planExpiresAt ? formatDate(o.planExpiresAt) : o.plan === 'lifetime' ? '∞' : '-'}
              </span>
            </button>
          ))}
        </ListCard>
      )}
      <ClientDetail org={open} onClose={() => setOpenId(null)} />
    </div>
  );
}
