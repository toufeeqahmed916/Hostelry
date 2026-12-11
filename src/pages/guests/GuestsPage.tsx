import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import EmptyState, { EmptyAction } from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import AppLayout from '../../components/layout/AppLayout';
import { Chips, Fab, HeroCard, HeroTile, ListCard, TopAdd } from '../../components/ui/kit';
import { collectErrors, normalizeCnic, normalizePhone, validateAmount, validateCnic, validatePastDate, validatePhone, validateRequired } from '../../domain/validation';
import { useAuth } from '../../contexts/AuthContext';
import { createGuest, getAllGuests } from '../../lib/guests';
import { getAllRooms } from '../../lib/rooms';
import { getAllStudents } from '../../lib/tenants';
import { formatPKR, getInitials } from '../../utils/format';
import { getDaysRemaining } from '../../utils/dates';
import { availableBedsForRoom, occupantsForRoom } from '../../utils/beds';
import GuestFormModal, { emptyGuestForm, type GuestFormErrors } from './GuestFormModal';

type Filter = 'active' | 'past' | 'all';

// Short-stay guests: summary card, Staying now / Checked out chips, one list card.
export default function GuestsPage() {
  const { hostel } = useAuth();
  const { t } = useTranslation();
  const hostelId = hostel!.id;
  const qc = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyGuestForm);
  const [filter, setFilter] = useState<Filter>('active');
  const [search, setSearch] = useState('');
  const [errors, setErrors] = useState<GuestFormErrors>({});

  const openAdd = (roomId = '') => {
    setForm({ ...emptyGuestForm(), roomId });
    setErrors({});
    setModalOpen(true);
  };

  useEffect(() => {
    const state = location.state as { openAddForRoom?: string; openAdd?: boolean } | null;
    if (state?.openAddForRoom || state?.openAdd) {
      openAdd(state.openAddForRoom ?? '');
      window.history.replaceState({}, '');
    }
  }, [location.state]);

  const roomsQ = useQuery({ queryKey: ['rooms', hostelId], queryFn: () => getAllRooms(hostelId) });
  const guestsQ = useQuery({ queryKey: ['guests', hostelId], queryFn: () => getAllGuests(hostelId) });
  const studentsQ = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) });
  const rooms = roomsQ.data ?? [];
  const guests = guestsQ.data ?? [];
  const students = studentsQ.data ?? [];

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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['guests', hostelId] });
      // A guest checking in changes bed occupancy shown on Rooms & Tenants too.
      qc.invalidateQueries({ queryKey: ['rooms', hostelId] });
      setModalOpen(false);
      setForm(emptyGuestForm());
    },
    meta: { successMessage: t('guests.checkedIn') },
  });

  const submit = () => {
    const errs: GuestFormErrors = collectErrors({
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
  const availableBeds = selectedRoom ? availableBedsForRoom(selectedRoom.beds, occupantsForRoom(selectedRoom.id, students, guests)) : [];

  const q = search.trim().toLowerCase();
  const filtered = guests
    .filter((g) => (filter === 'active' ? g.active : filter === 'past' ? !g.active : true))
    .filter((g) => !q || g.name.toLowerCase().includes(q) || (g.roomName ?? '').toLowerCase().includes(q) || (g.phone ?? '').includes(q));
  const staying = guests.filter((g) => g.active);
  const leavingSoon = staying.filter((g) => getDaysRemaining(g.checkOutDate) <= 1).length;
  const totalRevenue = guests.reduce((s, g) => s + g.totalAmount, 0);

  return (
    <AppLayout
      title={t('nav.guests')}
      search={search}
      onSearchChange={setSearch}
      searchPlaceholder={t('tenants.searchPlaceholder')}
      actions={<TopAdd label={t('common.add')} onClick={() => openAdd()} />}
    >
      <HeroCard tone="from-sky-600 to-blue-800">
        <p className="text-xs opacity-80">{t('guests.totalRevenue')}</p>
        <p className="font-currency-display text-[30px] leading-tight truncate">{formatPKR(totalRevenue)}</p>
        <div className="grid grid-cols-3 gap-2 mt-4">
          <HeroTile icon="hotel" value={staying.length} label={t('guests.stayingNow')} />
          <HeroTile icon="logout" tone={leavingSoon ? 'text-amber-300' : 'text-white'} value={leavingSoon} label={t('guests.leavingSoon')} />
          <HeroTile icon="history" value={guests.length - staying.length} label={t('finance.checkedOut')} />
        </div>
      </HeroCard>

      <Chips
        value={filter}
        onChange={setFilter}
        options={[
          { key: 'active', label: t('guests.stayingNow'), count: staying.length },
          { key: 'past', label: t('finance.checkedOut'), count: guests.length - staying.length },
          { key: 'all', label: t('common.all'), count: guests.length },
        ]}
      />

      {guestsQ.isLoading && <SkeletonList rows={3} />}
      {!guestsQ.isLoading && filtered.length === 0 && (
        guests.length === 0 ? (
          <EmptyState icon="person_add" title={t('guests.emptyTitle')} message={t('guests.emptyMessage')} action={<EmptyAction label={t('guests.add')} onClick={() => openAdd()} />} />
        ) : (
          <EmptyState icon="filter_list_off" title={t('guests.noMatch')} />
        )
      )}

      {filtered.length > 0 && (
        <ListCard>
          {filtered.map((g) => {
            const daysLeft = getDaysRemaining(g.checkOutDate);
            const overdue = g.active && daysLeft < 0;
            return (
              <button key={g.id} onClick={() => navigate(`/guests/${g.id}`)} className="w-full flex items-center gap-3 px-md py-3 text-start hover:bg-surface-container-low">
                <span className={`w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-sm shrink-0 ${g.active ? 'bg-tint-blue text-accent-blue' : 'bg-surface-container text-on-surface-variant'}`}>
                  {getInitials(g.name)}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-body-md font-bold truncate">{g.name}</span>
                  <span className="block text-xs text-on-surface-variant truncate">{[g.roomName, g.bed, t('guests.days', { count: g.days })].filter(Boolean).join(' · ')}</span>
                </span>
                <span className="text-end shrink-0">
                  <span className="block text-body-sm font-bold">{formatPKR(g.totalAmount)}</span>
                  <span className={`block text-[11px] font-semibold ${!g.active ? 'text-on-surface-variant' : overdue ? 'text-error' : daysLeft <= 1 ? 'text-pending-amber' : 'text-success-green'}`}>
                    {!g.active
                      ? t('finance.checkedOut')
                      : overdue
                        ? t('guests.daysOverdueShort', { count: Math.abs(daysLeft) })
                        : daysLeft === 0
                          ? t('guests.lastDay')
                          : t('guests.daysLeftShort', { count: daysLeft })}
                  </span>
                </span>
              </button>
            );
          })}
        </ListCard>
      )}

      <Fab icon="person_add" label={t('guests.add')} onClick={() => openAdd()} />

      <GuestFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        form={form}
        setForm={setForm}
        errors={errors}
        rooms={rooms}
        availableBeds={availableBeds}
        submitting={createMut.isPending}
        onSubmit={submit}
      />
    </AppLayout>
  );
}
