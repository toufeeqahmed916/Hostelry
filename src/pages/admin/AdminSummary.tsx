import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { listOrganizations, listRequests } from '../../lib/admin';
import { statusKey } from './ClientsTab';

type Tab = 'requests' | 'clients' | 'settings';

// Three numbers at the top of /admin: new requests, clients, and clients that need a look.
// Uses the same cached lists as the tabs, so it costs nothing extra.
export default function AdminSummary({ onOpen }: { onOpen: (t: Tab) => void }) {
  const { t } = useTranslation();
  const pending = useQuery({ queryKey: ['admin-requests', 'pending'], queryFn: () => listRequests('pending') });
  const orgs = useQuery({ queryKey: ['admin-orgs'], queryFn: listOrganizations });
  const list = orgs.data ?? [];
  const attention = list.filter((o) => ['expiring', 'grace', 'read_only', 'suspended'].includes(statusKey(o))).length;

  const cards = [
    { icon: 'inbox', value: pending.data?.length ?? '…', label: t('admin.summary.requests'), tone: 'from-orange-400 to-amber-500', tab: 'requests' as Tab },
    { icon: 'apartment', value: orgs.data ? list.length : '…', label: t('admin.summary.clients'), tone: 'from-sky-500 to-blue-600', tab: 'clients' as Tab },
    { icon: 'priority_high', value: orgs.data ? attention : '…', label: t('admin.summary.attention'), tone: 'from-rose-500 to-red-600', tab: 'clients' as Tab },
  ];
  return (
    <div className="grid grid-cols-3 gap-card-gap">
      {cards.map((c) => (
        <button key={c.icon} onClick={() => onOpen(c.tab)} className="bg-surface-card rounded-3xl p-3 md:p-md custom-shadow text-start active:scale-[0.98] transition-transform">
          <span className={`w-10 h-10 rounded-xl bg-gradient-to-br ${c.tone} text-white flex items-center justify-center`}>
            <span className="material-symbols-outlined" style={{ fontSize: 20 }}>{c.icon}</span>
          </span>
          <p className="font-bold text-[22px] leading-tight mt-2">{c.value}</p>
          <p className="text-[11px] text-on-surface-variant leading-tight">{c.label}</p>
        </button>
      ))}
    </div>
  );
}
