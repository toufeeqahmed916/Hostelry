import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import EmptyState, { EmptyAction } from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import AppLayout from '../../components/layout/AppLayout';
import Ring from '../../components/ui/Ring';
import { collectErrors, validateRequired } from '../../domain/validation';
import { useAuth } from '../../contexts/AuthContext';
import { createRoom, getAllRooms, updateRoom } from '../../lib/rooms';
import { getAllGuests } from '../../lib/guests';
import { getAllStudents } from '../../lib/tenants';
import { Room } from '../../types';
import { occupantsForRoom } from '../../utils/beds';
import { getAllPayments } from '../../lib/payments';
import { rentStatus } from '../../domain/collection';
import RoomCard, { BedLegend } from './RoomCard';
import RoomFormModal, { emptyRoomForm } from './RoomFormModal';

type Filter = 'all' | 'space' | 'full';

// Rooms: one summary card, filter chips, then a card per room with its beds.
// Deleting a room is on the room's own page.
export default function RoomsPage() {
  const { hostel } = useAuth();
  const { t } = useTranslation();
  const hostelId = hostel!.id;
  const qc = useQueryClient();
  const location = useLocation();
  const [errors, setErrors] = useState<Partial<Record<'name' | 'beds' | 'floor', string>>>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Room | null>(null);
  const [form, setForm] = useState(emptyRoomForm);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const roomsQ = useQuery({ queryKey: ['rooms', hostelId], queryFn: () => getAllRooms(hostelId) });
  const studentsQ = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) });
  const guestsQ = useQuery({ queryKey: ['guests', hostelId], queryFn: () => getAllGuests(hostelId) });
  const paymentsQ = useQuery({ queryKey: ['payments-all', hostelId], queryFn: () => getAllPayments(hostelId) });
  const rooms = roomsQ.data ?? [];
  const students = studentsQ.data ?? [];
  const guests = guestsQ.data ?? [];
  const statusOf = useMemo(() => {
    const payments = paymentsQ.data ?? [];
    const byId = new Map(students.map((s) => [s.id, s]));
    return (id: string) => {
      const s = byId.get(id);
      return s ? rentStatus(s, payments) : 'paid';
    };
  }, [students, paymentsQ.data]);

  const withPeople = rooms.map((r) => ({ room: r, occupants: occupantsForRoom(r.id, students, guests) }));
  const hasSpace = (x: (typeof withPeople)[number]) => x.occupants.length < x.room.beds;
  const counts: Record<Filter, number> = {
    all: rooms.length,
    space: withPeople.filter(hasSpace).length,
    full: withPeople.filter((x) => !hasSpace(x)).length,
  };
  const q = search.trim().toLowerCase();
  const shown = withPeople
    .filter((x) => filter === 'all' || (filter === 'space' ? hasSpace(x) : !hasSpace(x)))
    .filter((x) => !q || x.room.name.toLowerCase().includes(q));

  const totalBeds = rooms.reduce((s, r) => s + r.beds, 0);
  const activeGuests = guests.filter((g) => g.active).length;
  const occupiedBeds = students.filter((s) => s.active).length + activeGuests;
  const pct = totalBeds ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

  const invalidate = () => qc.invalidateQueries({ queryKey: ['rooms', hostelId] });
  const createMut = useMutation({
    mutationFn: () => createRoom(hostelId, { ...form, name: form.name.trim() }),
    onSuccess: () => { invalidate(); setModalOpen(false); },
    meta: { successMessage: t('rooms.added') },
  });
  const updateMut = useMutation({
    mutationFn: () => updateRoom(editing!.id, { ...form, name: form.name.trim() }),
    onSuccess: () => { invalidate(); setModalOpen(false); },
    meta: { successMessage: t('rooms.updated') },
  });

  const occupiedInEditing = editing ? occupantsForRoom(editing.id, students, guests).length : 0;
  const submit = () => {
    const name = form.name.trim().toLowerCase();
    const errs = collectErrors({
      name:
        validateRequired(form.name, t('rooms.name')) ??
        (rooms.some((r) => r.id !== editing?.id && r.name.trim().toLowerCase() === name) ? t('rooms.nameTaken') : null),
      beds: !Number.isInteger(form.beds) || form.beds < 1
        ? t('rooms.atLeastOneBed')
        : form.beds > 26
          ? t('rooms.maxBeds')
          : form.beds < occupiedInEditing
            ? t('rooms.bedsBelowOccupied', { count: occupiedInEditing })
            : null,
      floor: Number.isInteger(form.floor) && form.floor >= 0 ? null : t('rooms.floorInvalid'),
    });
    setErrors(errs);
    if (Object.keys(errs).length === 0) (editing ? updateMut : createMut).mutate();
  };

  const openAdd = () => { setEditing(null); setForm(emptyRoomForm); setErrors({}); setModalOpen(true); };
  const openEdit = (room: Room) => {
    setEditing(room);
    setErrors({});
    setForm({ name: room.name, beds: room.beds, floor: room.floor, type: room.type, branch: room.branch, notes: room.notes ?? '' });
    setModalOpen(true);
  };

  // Deep links: "Add room" from the dashboard, "Edit" from a room's page.
  useEffect(() => {
    const state = location.state as { openAdd?: boolean; openEditFor?: string } | null;
    if (state?.openAdd) {
      openAdd();
      window.history.replaceState({}, '');
    } else if (state?.openEditFor) {
      const r = rooms.find((x) => x.id === state.openEditFor);
      if (r) {
        openEdit(r);
        window.history.replaceState({}, '');
      }
    }
  }, [location.state, rooms]); // eslint-disable-line react-hooks/exhaustive-deps

  const stats = [
    { label: t('rooms.totalRooms'), value: rooms.length },
    { label: t('rooms.bedsTaken'), value: occupiedBeds },
    { label: t('rooms.vacant'), value: Math.max(0, totalBeds - occupiedBeds) },
    { label: t('nav.guests'), value: activeGuests },
  ];

  return (
    <AppLayout
      title={t('nav.rooms')}
      search={search}
      onSearchChange={setSearch}
      searchPlaceholder={t('rooms.searchPlaceholder')}
      actions={
        <button onClick={openAdd} className="hidden md:flex px-4 py-2.5 bg-on-chrome text-chrome rounded-lg font-label-md text-label-md items-center gap-2 whitespace-nowrap">
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
          {t('common.add')}
        </button>
      }
    >
      {/* Summary: beds used ring and four numbers */}
      <section className="rounded-3xl bg-primary text-on-primary p-md custom-shadow-lg flex items-center gap-4">
        <Ring pct={pct} size={72} stroke={8}>
          <span className="font-bold text-body-sm leading-none">{pct}%</span>
          <span className="text-[9px] opacity-70 mt-0.5">{t('tenants.occupiedShort')}</span>
        </Ring>
        <div className="flex-1 grid grid-cols-2 gap-x-3 gap-y-2 min-w-0">
          {stats.map((s) => (
            <div key={s.label} className="min-w-0">
              <p className="font-bold text-[20px] leading-tight">{s.value}</p>
              <p className="text-[11px] opacity-70 truncate">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-md px-md md:mx-0 md:px-0">
        {(['all', 'space', 'full'] as Filter[]).map((f) => {
          const on = filter === f;
          return (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`h-9 ps-4 pe-1.5 rounded-full text-body-sm font-semibold shrink-0 flex items-center gap-2 border transition-colors ${on ? 'bg-on-surface text-surface border-on-surface' : 'bg-surface-card border-border-subtle text-on-surface-variant'}`}
            >
              {t(`rooms.filters.${f}`)}
              <span className={`min-w-[24px] h-6 px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center ${on ? 'bg-surface/20' : 'bg-surface-container'}`}>{counts[f]}</span>
            </button>
          );
        })}
      </div>
      {rooms.length > 0 && <BedLegend />}

      {roomsQ.isLoading && <SkeletonList rows={4} />}
      {!roomsQ.isLoading && shown.length === 0 && (
        rooms.length === 0 ? (
          <EmptyState icon="bed" title={t('rooms.emptyTitle')} message={t('rooms.emptyMessage')} action={<EmptyAction label={t('dashboard.addRoom')} onClick={openAdd} />} />
        ) : (
          <EmptyState icon="search_off" title={t('rooms.noMatch')} />
        )
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-md">
        {shown.map(({ room, occupants }) => (
          <RoomCard key={room.id} room={room} occupants={occupants} statusOf={statusOf} onEdit={() => openEdit(room)} />
        ))}
      </div>

      <button
        onClick={openAdd}
        aria-label={t('dashboard.addRoom')}
        className="md:hidden fixed end-5 z-40 w-14 h-14 rounded-2xl bg-primary text-on-primary shadow-[0_10px_24px_-6px_rgb(0_0_0/0.45)] flex items-center justify-center active:scale-95 transition-transform"
        style={{ bottom: 'calc(env(safe-area-inset-bottom) + 92px)' }}
      >
        <span className="material-symbols-outlined" style={{ fontSize: 28 }}>add_home</span>
      </button>

      <RoomFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editing={!!editing}
        form={form}
        setForm={setForm}
        errors={errors}
        tooFew={!!editing && form.beds < occupiedInEditing}
        submitting={createMut.isPending || updateMut.isPending}
        onSubmit={submit}
      />
    </AppLayout>
  );
}
