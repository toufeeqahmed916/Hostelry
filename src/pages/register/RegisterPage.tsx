import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import AppLayout from '../../components/layout/AppLayout';
import { SearchBox } from '../../components/layout/Topbar';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { Chips, HeroCard, HeroTile, ListCard } from '../../components/ui/kit';
import { toast } from '../../components/ui/toast';
import { useAuth } from '../../contexts/AuthContext';
import { useOwnerProfile } from '../../hooks/useOwnerProfile';
import { getAllGuests } from '../../lib/guests';
import { getAllStudents } from '../../lib/tenants';
import { todayISO } from '../../lib/errors';
import { buildRegister, type MissingField, type RegisterFilter } from '../../domain/register';
import { formatDate, monthName } from '../../utils/format';
import { formatPhone } from '../../domain/validation';
import { copyRegister, downloadRegister, printRegister } from './exportRegister';

const MISSING_KEY: Record<MissingField, string> = {
  cnic: 'register.missing.cnic',
  fatherName: 'register.missing.fatherName',
  address: 'register.missing.address',
  phone: 'register.missing.phone',
};

// Hotel Eye / police register: who stays here with CNIC, father's name and
// address, ready to download for Excel, copy into a sheet, or print.
export default function RegisterPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { hostel } = useAuth();
  const { hostelName } = useOwnerProfile();
  const hostelId = hostel!.id;
  const [filter, setFilter] = useState<RegisterFilter>('now');
  const [search, setSearch] = useState('');

  const studentsQ = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) });
  const guestsQ = useQuery({ queryKey: ['guests', hostelId], queryFn: () => getAllGuests(hostelId) });
  const students = studentsQ.data ?? [];
  const guests = guestsQ.data ?? [];
  const today = todayISO();

  const count = (f: RegisterFilter) => buildRegister(students, guests, f, today).length;
  const q = search.trim().toLowerCase();
  const rows = buildRegister(students, guests, filter, today).filter(
    (r) => !q || [r.name, r.fatherName, r.cnic, r.phone, r.room].some((v) => v.toLowerCase().includes(q))
  );
  const now = buildRegister(students, guests, 'now', today);
  const incomplete = now.filter((r) => r.missing.length > 0).length;

  const copy = async () => {
    try {
      await copyRegister(rows);
      toast.success(t('register.copied'));
    } catch {
      toast.error(t('errors.generic'));
    }
  };
  const print = () => {
    if (!printRegister(rows, hostelName || '')) toast.error(t('register.popupBlocked'));
  };

  const action = 'flex flex-col items-center gap-1 py-2.5 rounded-2xl bg-surface-card border border-border-subtle text-xs font-semibold custom-shadow disabled:opacity-40';

  return (
    <AppLayout title={t('register.title')}>
      <HeroCard tone="from-sky-700 to-blue-900">
        <p className="text-xs opacity-80">{t('register.heroLabel')}</p>
        <p className="font-currency-display text-[30px] leading-tight">{now.length}</p>
        <div className="grid grid-cols-3 gap-2 mt-4">
          <HeroTile icon="person" tone="text-emerald-300" value={now.filter((r) => r.kind === 'tenant').length} label={t('register.tenants')} />
          <HeroTile icon="luggage" tone="text-sky-300" value={now.filter((r) => r.kind === 'guest').length} label={t('register.guests')} />
          <HeroTile icon="warning" tone={incomplete ? 'text-amber-300' : 'text-emerald-300'} value={incomplete} label={t('register.incomplete')} />
        </div>
      </HeroCard>

      <p className="text-xs text-on-surface-variant -mt-1">{t('register.intro')}</p>

      <div className="grid grid-cols-3 gap-2">
        <button onClick={() => downloadRegister(rows)} disabled={!rows.length} className={action}>
          <span className="material-symbols-outlined text-success-green">download</span>{t('register.download')}
        </button>
        <button onClick={copy} disabled={!rows.length} className={action}>
          <span className="material-symbols-outlined text-sky-600">content_copy</span>{t('register.copy')}
        </button>
        <button onClick={print} disabled={!rows.length} className={action}>
          <span className="material-symbols-outlined text-violet-600">print</span>{t('register.print')}
        </button>
      </div>

      <SearchBox value={search} onChange={setSearch} placeholder={t('register.search')} />
      <Chips<RegisterFilter>
        options={[
          { key: 'now', label: t('register.filters.now'), count: count('now') },
          { key: 'month', label: t('register.filters.month'), count: count('month') },
          { key: 'all', label: t('register.filters.all'), count: count('all') },
        ]}
        value={filter}
        onChange={setFilter}
      />

      {studentsQ.isLoading || guestsQ.isLoading ? (
        <SkeletonList rows={4} />
      ) : rows.length === 0 ? (
        <EmptyState icon="badge" title={t('register.emptyTitle')} message={t('register.emptyMessage')} />
      ) : (
        <ListCard>
          {rows.map((r) => (
            <button
              key={`${r.kind}-${r.id}`}
              onClick={() => navigate(r.kind === 'tenant' ? `/students/${r.id}` : `/guests/${r.id}`)}
              className="w-full flex items-start gap-3 px-md py-3 text-start hover:bg-surface-container-low"
            >
              <span className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${r.kind === 'tenant' ? 'bg-emerald-100 text-emerald-700' : 'bg-sky-100 text-sky-700'}`}>
                <span className="material-symbols-outlined" style={{ fontSize: 20 }}>{r.kind === 'tenant' ? 'person' : 'luggage'}</span>
              </span>
              <span className="flex-1 min-w-0">
                <span className="flex items-center gap-2">
                  <span className="font-bold text-body-sm truncate">{r.name}</span>
                  {r.cnicPhotos && <span className="material-symbols-outlined text-success-green" style={{ fontSize: 16 }} title={t('register.hasPhotos')}>id_card</span>}
                </span>
                {r.fatherName && <span className="block text-xs text-on-surface-variant truncate">{t('register.sonOf', { name: r.fatherName })}</span>}
                <span className="block text-xs text-on-surface-variant break-words" dir="auto">
                  {[r.cnic, formatPhone(r.phone), [r.room, r.bed].filter(Boolean).join(' · ')].filter(Boolean).join('  |  ')}
                </span>
                <span className="block text-[11px] text-on-surface-variant mt-0.5">
                  {t('register.inOut', {
                    in: formatDate(r.checkIn),
                    out: r.checkOut ? formatDate(r.checkOut) : r.staying ? t('register.staying') : r.leftMonth ? `${monthName(r.leftMonth.month)} ${r.leftMonth.year}` : '-',
                  })}
                </span>
                {r.missing.length > 0 && (
                  <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-pending-amber/10 text-pending-amber text-[11px] font-semibold">
                    <span className="material-symbols-outlined" style={{ fontSize: 13 }}>warning</span>
                    {t('register.missingLine', { list: r.missing.map((m) => t(MISSING_KEY[m])).join(', ') })}
                  </span>
                )}
              </span>
              <span className="material-symbols-outlined text-on-surface-variant rtl-flip mt-2" style={{ fontSize: 18 }}>chevron_right</span>
            </button>
          ))}
        </ListCard>
      )}
    </AppLayout>
  );
}
