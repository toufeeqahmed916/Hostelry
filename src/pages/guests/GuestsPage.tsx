import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import EmptyState, { EmptyAction } from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import AppLayout from '../../components/layout/AppLayout';
import Modal from '../../components/ui/Modal';
import { Badge, Field, inputCls } from '../../components/ui/Field';
import { CnicInput, MoneyInput, PhoneInput } from '../../components/ui/inputs';
import { collectErrors, normalizeCnic, normalizePhone, todayISO, validateAmount, validateCnic, validatePastDate, validatePhone, validateRequired } from '../../domain/validation';
import { useAuth } from '../../contexts/AuthContext';
import { createGuest, getAllGuests } from '../../lib/guests';
import { getAllRooms } from '../../lib/rooms';
import { getAllStudents } from '../../lib/tenants';
import { formatPKR, getInitials } from '../../utils/format';
import { getDaysRemaining } from '../../utils/dates';
import { availableBedsForRoom, occupantsForRoom } from '../../utils/beds';

type Filter = 'active' | 'past' | 'all';

const emptyForm = () => ({ name: '', phone: '', cnic: '', roomId: '', bed: '', dailyRate: 0, days: 1, checkInDate: todayISO(), notes: '' });
type FormErrors = Partial<Record<'name' | 'phone' | 'cnic' | 'dailyRate' | 'days' | 'checkInDate', string>>;

export default function GuestsPage() {
  const { hostel } = useAuth();
  const { t } = useTranslation();
  const hostelId = hostel!.id;
  const qc = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [filter, setFilter] = useState<Filter>('active');
  const [search, setSearch] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});

  useEffect(() => {
    const roomId = (location.state as any)?.openAddForRoom;
    if (roomId) {
      setForm({ ...emptyForm(), roomId });
      setErrors({});
      setModalOpen(true);
      window.history.replaceState({}, '');
    }
  }, [location.state]);

  const roomsQ = useQuery({ queryKey: ['rooms', hostelId], queryFn: () => getAllRooms(hostelId) });
  const guestsQ = useQuery({ queryKey: ['guests', hostelId], queryFn: () => getAllGuests(hostelId) });
  const studentsQ = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) });
  const rooms = roomsQ.data ?? [];
  const guests = guestsQ.data ?? [];
  const students = studentsQ.data ?? [];

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['guests', hostelId] });
    // A guest checking in/out changes bed occupancy shown on Rooms & Students too.
    qc.invalidateQueries({ queryKey: ['rooms', hostelId] });
  };

  const createMut = useMutation({
    mutationFn: () => {
      const checkOut = new Date(form.checkInDate);
      checkOut.setDate(checkOut.getDate() + Number(form.days));
      return createGuest(hostelId, {
        ...form,
        name: form.name.trim(),
        phone: normalizePhone(form.phone) || undefined,
        cnic: form.cnic ? normalizeCnic(form.cnic) : undefined,
        totalAmount: Number(form.dailyRate) * Number(form.days),
        checkOutDate: checkOut.toISOString().slice(0, 10),
        active: true,
      });
    },
    onSuccess: () => { invalidate(); setModalOpen(false); setForm(emptyForm()); },
    meta: { successMessage: t('guests.checkedIn') },
  });

  const submit = () => {
    const errs: FormErrors = collectErrors({
      name: validateRequired(form.name, t('common.name')),
      phone: validatePhone(form.phone),
      cnic: validateCnic(form.cnic),
      dailyRate: validateAmount(form.dailyRate, { label: t('guests.dailyRate') }),
      days: Number.isInteger(form.days) && form.days >= 1 ? null : t('guests.atLeastOneDay'),
      checkInDate: validatePastDate(form.checkInDate, { label: t('guests.checkInDate') }),
    });
    setErrors(errs);
    if (Object.keys(errs).length === 0) createMut.mutate();
  };

  const selectedRoom = rooms.find((r) => r.id === form.roomId);
  const availableBeds = selectedRoom
    ? availableBedsForRoom(selectedRoom.beds, occupantsForRoom(selectedRoom.id, students, guests))
    : [];

  const selectRoom = (roomId: string) => setForm((f) => ({ ...f, roomId, bed: '' }));

  const filtered = guests
  .filter((g) => {
    if (filter === 'active') return g.active;
    if (filter === 'past') return !g.active;
    return true;
  })
  .filter((g) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return g.name.toLowerCase().includes(q) || (g.roomName ?? '').toLowerCase().includes(q) || (g.phone ?? '').includes(q);
  });
  const activeCount = guests.filter((g) => g.active).length;
  const totalRevenue = guests.reduce((s, g) => s + g.totalAmount, 0);

  return (
    <AppLayout
      title={t('nav.guests')}
      search={search}
      onSearchChange={setSearch}
      searchPlaceholder={t('tenants.searchPlaceholder')}
      actions={
        <button onClick={() => { setForm(emptyForm()); setErrors({}); setModalOpen(true); }} className="px-4 py-2.5 bg-on-chrome text-chrome rounded-lg font-label-md text-label-md flex items-center gap-2 whitespace-nowrap">
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
          {t('common.add')}
        </button>
      }
    >
      <div className="bg-primary text-on-primary rounded-2xl p-md custom-shadow">
        <p className="text-xs opacity-60 tracking-wide">{t('guests.totalRevenue')}</p>
        <p className="font-currency-display text-[28px] font-bold mt-1">{formatPKR(totalRevenue)}</p>
        <p className="text-xs opacity-60 mt-1.5">{t('guests.stayingNowCount', { count: activeCount })}</p>
      </div>

      <div className="flex gap-2">
        {(['active', 'past', 'all'] as Filter[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-1.5 rounded-full text-body-sm font-semibold ${filter === f ? 'bg-primary text-on-primary' : 'bg-surface-container text-on-surface-variant'}`}
          >
            {f === 'active' ? t('guests.stayingNow') : f === 'past' ? t('finance.checkedOut') : t('common.all')}
          </button>
        ))}
      </div>

      {guestsQ.isLoading && <SkeletonList rows={3} />}
      {!guestsQ.isLoading && filtered.length === 0 && (
        guests.length === 0 ? (
          <EmptyState
            icon="person_add"
            title={t('guests.emptyTitle')}
            message={t('guests.emptyMessage')}
            action={<EmptyAction label={t('guests.add')} onClick={() => { setForm(emptyForm()); setErrors({}); setModalOpen(true); }} />}
          />
        ) : (
          <EmptyState icon="filter_list_off" title={t('guests.noMatch')} />
        )
      )}

      <div className="space-y-3">
        {filtered.map((g) => {
          const daysLeft = getDaysRemaining(g.checkOutDate);
          const overdue = g.active && daysLeft < 0;
          return (
            <button
              key={g.id}
              onClick={() => navigate(`/guests/${g.id}`)}
              className="w-full bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3 text-start hover:shadow-md transition-shadow"
            >
              <div className="w-11 h-11 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: g.active ? 'rgb(var(--c-tint-blue))' : 'rgb(var(--c-surface-container))' }}>
                <span className="font-bold text-sm" style={{ color: g.active ? 'rgb(var(--c-accent-blue))' : 'rgb(var(--c-muted))' }}>{getInitials(g.name)}</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-body-lg text-body-lg truncate">{g.name}</p>
                <p className="text-xs text-on-surface-variant">{[g.roomName, g.bed, t('guests.days', { count: g.days })].filter(Boolean).join(' · ')}</p>
              </div>
              <div className="text-end shrink-0">
                <p className="text-body-sm font-bold mb-1">{formatPKR(g.totalAmount)}</p>
                {g.active ? (
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${overdue ? 'bg-error-container text-on-error-container' : 'bg-success-green/10 text-success-green'}`}>
                    {overdue ? t('guests.daysOverdueShort', { count: Math.abs(daysLeft) }) : daysLeft === 0 ? t('guests.lastDay') : t('guests.daysLeftShort', { count: daysLeft })}
                  </span>
                ) : (
                  <Badge tone="neutral">{t('finance.checkedOut')}</Badge>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t('guests.add')}>
        <form noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <Field label={t('common.name')} error={errors.name}>
            <input className={inputCls(errors.name)} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('welcome.phoneOptional')} error={errors.phone}>
              <PhoneInput value={form.phone} error={errors.phone} onChange={(phone) => setForm({ ...form, phone })} />
            </Field>
            <Field label={t('tenants.cnicOptional')} error={errors.cnic}>
              <CnicInput value={form.cnic} error={errors.cnic} onChange={(cnic) => setForm({ ...form, cnic })} />
            </Field>
          </div>

          <div className="mb-3">
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1.5">{t('tenants.selectRoom')}</label>
            {rooms.length === 0 && <p className="text-body-sm text-on-surface-variant">{t('tenants.addRoomFirst')}</p>}
            <div className="flex flex-wrap gap-2">
              {rooms.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => selectRoom(r.id)}
                  className={`px-4 py-2 rounded-full text-body-sm font-semibold ${form.roomId === r.id ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface'}`}
                >
                  {r.name}
                </button>
              ))}
            </div>
          </div>

          {selectedRoom && (
            <div className="mb-3">
              <label className="block font-label-md text-label-md text-on-surface-variant mb-1.5">{t('tenants.selectBed')}</label>
              {availableBeds.length === 0 ? (
                <p className="text-body-sm text-error">{t('tenants.roomFull')}</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {availableBeds.map((bed) => (
                    <button
                      key={bed}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, bed }))}
                      className={`px-4 py-2 rounded-full text-body-sm font-semibold ${form.bed === bed ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface'}`}
                    >
                      {bed}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Field label={t('guests.dailyRateRs')} error={errors.dailyRate}>
              <MoneyInput value={form.dailyRate} error={errors.dailyRate} onChange={(dailyRate) => setForm({ ...form, dailyRate })} />
            </Field>
            <Field label={t('guests.numberOfDays')} error={errors.days}>
              <input type="number" inputMode="numeric" min={1} step={1} className={inputCls(errors.days)} value={form.days} onChange={(e) => setForm({ ...form, days: Number(e.target.value) })} />
            </Field>
          </div>
          <Field label={t('guests.checkInDate')} error={errors.checkInDate}>
            <input type="date" max={todayISO()} className={inputCls(errors.checkInDate)} value={form.checkInDate} onChange={(e) => setForm({ ...form, checkInDate: e.target.value })} />
          </Field>
          <p className="text-xs text-on-surface-variant mb-3">
            {t('guests.totalNote', { amount: formatPKR(Number(form.dailyRate) * Number(form.days)) })}
          </p>
          <button type="submit" disabled={createMut.isPending || !form.roomId || !form.bed} className="w-full py-3 bg-primary text-on-primary rounded-full font-label-md text-label-md disabled:opacity-50">
            {t('guests.add')}
          </button>
        </form>
      </Modal>
    </AppLayout>
  );
}
