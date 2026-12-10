import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import EmptyState, { EmptyAction } from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import { valueLabel } from '../../i18n/labels';
import AppLayout from '../../components/layout/AppLayout';
import Modal from '../../components/ui/Modal';
import { Field, inputClass, inputCls } from '../../components/ui/Field';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { toast } from '../../components/ui/toast';
import { collectErrors, validateRequired } from '../../domain/validation';
import { useAuth } from '../../contexts/AuthContext';
import { createRoom, deleteRoom, getAllRooms, updateRoom } from '../../lib/rooms';
import { getAllGuests } from '../../lib/guests';
import { getAllStudents } from '../../lib/tenants';
import { Room } from '../../types';
import { allBedsForRoom, occupantsForRoom } from '../../utils/beds';
import { useLocation } from 'react-router-dom';

const emptyForm = { name: '', beds: 1, floor: 1, type: 'Shared' as Room['type'], branch: 'Main Branch', notes: '' };

export default function RoomsPage() {
  const { hostel } = useAuth();
  const { t } = useTranslation();
  const hostelId = hostel!.id;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [errors, setErrors] = useState<Partial<Record<'name' | 'beds' | 'floor', string>>>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Room | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState('');

  const roomsQ = useQuery({ queryKey: ['rooms', hostelId], queryFn: () => getAllRooms(hostelId) });
  const studentsQ = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) });
  const guestsQ = useQuery({ queryKey: ['guests', hostelId], queryFn: () => getAllGuests(hostelId) });
  const rooms = roomsQ.data ?? [];
  const students = studentsQ.data ?? [];
  const guests = guestsQ.data ?? [];

  const filteredRooms = useMemo(
    () => rooms.filter((r) => r.name.toLowerCase().includes(search.toLowerCase())),
    [rooms, search]
  );

  const totalBeds = rooms.reduce((s, r) => s + r.beds, 0);
  const occupiedBeds = students.filter((s) => s.active).length + guests.filter((g) => g.active).length;
  const vacantBeds = totalBeds - occupiedBeds;
  const activeGuestCount = guests.filter((g) => g.active).length;

  const invalidate = () => qc.invalidateQueries({ queryKey: ['rooms', hostelId] });

  const createMut = useMutation({
    mutationFn: () => createRoom(hostelId, { ...form, name: form.name.trim() }),
    onSuccess: () => { invalidate(); closeModal(); },
    meta: { successMessage: t('rooms.added') },
  });

  const updateMut = useMutation({
    mutationFn: () => updateRoom(editing!.id, { ...form, name: form.name.trim() }),
    onSuccess: () => { invalidate(); closeModal(); },
    meta: { successMessage: t('rooms.updated') },
  });

  const deleteMut = useMutation({ mutationFn: (id: string) => deleteRoom(id), onSuccess: invalidate, meta: { successMessage: t('rooms.deleted') } });

  const handleDelete = async (room: Room) => {
    const occupants = occupantsForRoom(room.id, students, guests);
    if (occupants.length > 0) {
      toast.error(t('rooms.stillOccupied', { room: room.name, count: occupants.length }));
      return;
    }
    if (await confirm({ title: t('rooms.deleteTitle', { room: room.name }), message: t('rooms.cannotUndo'), danger: true })) deleteMut.mutate(room.id);
  };

  const submit = () => {
    const occupied = editing ? occupantsForRoom(editing.id, students, guests).length : 0;
    const name = form.name.trim().toLowerCase();
    const errs = collectErrors({
      name:
        validateRequired(form.name, t('rooms.name')) ??
        (rooms.some((r) => r.id !== editing?.id && r.name.trim().toLowerCase() === name) ? t('rooms.nameTaken') : null),
      beds: !Number.isInteger(form.beds) || form.beds < 1
        ? t('rooms.atLeastOneBed')
        : form.beds > 26
          ? t('rooms.maxBeds')
          : form.beds < occupied
            ? t('rooms.bedsBelowOccupied', { count: occupied })
            : null,
      floor: Number.isInteger(form.floor) && form.floor >= 0 ? null : t('rooms.floorInvalid'),
    });
    setErrors(errs);
    if (Object.keys(errs).length === 0) (editing ? updateMut : createMut).mutate();
  };

  const openAdd = () => { setEditing(null); setForm(emptyForm); setErrors({}); setModalOpen(true); };
  const location = useLocation();

useEffect(() => {
  if ((location.state as any)?.openAdd) {
    openAdd();
    window.history.replaceState({}, '');
  }
}, [location.state]);
  const openEdit = (room: Room) => {
    setEditing(room);
    setErrors({});
    setForm({ name: room.name, beds: room.beds, floor: room.floor, type: room.type, branch: room.branch, notes: room.notes ?? '' });
    setModalOpen(true);
  };
  const closeModal = () => setModalOpen(false);

  return (
    <AppLayout
      title={t('nav.rooms')}
      search={search}
      onSearchChange={setSearch}
      searchPlaceholder={t('rooms.searchPlaceholder')}
      actions={
        <button onClick={openAdd} className="px-4 py-2.5 bg-on-chrome text-chrome rounded-lg font-label-md text-label-md flex items-center gap-2 whitespace-nowrap">
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
          {t('common.add')}
        </button>
      }
    >
            <section className="flex flex-wrap gap-card-gap">
        <StatBlock label={t('rooms.totalRooms')} value={rooms.length} />
        <StatBlock label={t('rooms.bedsTaken')} value={occupiedBeds} tone="text-success-green" />
        <StatBlock label={t('rooms.vacant')} value={vacantBeds} />
        <StatBlock label={t('nav.guests')} value={activeGuestCount} tone="text-pending-amber" />
      </section>

      {roomsQ.isLoading && <SkeletonList rows={4} />}
      {!roomsQ.isLoading && filteredRooms.length === 0 && (
        rooms.length === 0 ? (
          <EmptyState icon="bed" title={t('rooms.emptyTitle')} message={t('rooms.emptyMessage')} action={<EmptyAction label={t('dashboard.addRoom')} onClick={openAdd} />} />
        ) : (
          <EmptyState icon="search_off" title={t('rooms.noMatch')} />
        )
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-md">
        {filteredRooms.map((room) => {
          const occupants = occupantsForRoom(room.id, students, guests);
          const beds = allBedsForRoom(room.beds);
          const vacant = beds.length - occupants.length;
          return (
            <div
              key={room.id}
              onClick={() => navigate(`/rooms/${room.id}`)}
              className="bg-surface-card rounded-2xl p-md custom-shadow cursor-pointer hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-headline-sm text-headline-sm">{room.name}</h3>
                  <p className="text-xs text-on-surface-variant mt-0.5">
                    {valueLabel('roomType', room.type)} · {t('rooms.floorN', { floor: room.floor })}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${vacant > 0 ? 'bg-success-green/10 text-success-green' : 'bg-surface-container text-on-surface-variant'}`}>
                    {t('rooms.vacantCount', { count: vacant })}
                  </span>
                  <button onClick={(e) => { e.stopPropagation(); openEdit(room); }} aria-label={t('common.edit')} className="p-1.5 rounded-full hover:bg-surface-container">
                    <span className="material-symbols-outlined" style={{ fontSize: 18 }}>edit</span>
                  </button>
                  <button onClick={(e) => { e.stopPropagation(); handleDelete(room); }} aria-label={t('common.delete')} className="p-1.5 rounded-full hover:bg-surface-container">
                    <span className="material-symbols-outlined text-error" style={{ fontSize: 18 }}>delete</span>
                  </button>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {beds.map((bed) => {
                  const occ = occupants.find((o) => o.bed === bed);
                  if (!occ) {
                    return (
                      <span key={bed} className="px-3 py-2 rounded-full bg-surface-container-low text-on-surface-variant text-xs font-medium">
                        {t('rooms.empty')}
                      </span>
                    );
                  }
                  return (
                    <span
                      key={bed}
                      className={`px-3 py-2 rounded-full text-xs font-semibold flex flex-col leading-tight ${
                        occ.type === 'guest' ? 'bg-pending-amber text-on-primary' : 'bg-primary text-on-primary'
                      }`}
                    >
                      {occ.name}
                      {occ.type === 'guest' && <span className="text-[9px] opacity-80 font-medium uppercase">{t('rooms.guest')}</span>}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={modalOpen} onClose={closeModal} title={editing ? t('rooms.editTitle') : t('dashboard.addRoom')}>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <Field label={t('rooms.name')} error={errors.name}>
            <input className={inputCls(errors.name)} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t('rooms.namePlaceholder')} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('rooms.beds')} error={errors.beds}>
              <input type="number" inputMode="numeric" min={1} max={26} step={1} className={inputCls(errors.beds)} value={form.beds} onChange={(e) => setForm({ ...form, beds: Number(e.target.value) })} />
            </Field>
            <Field label={t('rooms.floor')} error={errors.floor} hint={t('rooms.floorHint')}>
              <input type="number" inputMode="numeric" min={0} step={1} className={inputCls(errors.floor)} value={form.floor} onChange={(e) => setForm({ ...form, floor: Number(e.target.value) })} />
            </Field>
          </div>
          <Field label={t('rooms.type')}>
            <select className={inputClass} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as Room['type'] })}>
              <option value="Single">{valueLabel('roomType', 'Single')}</option>
              <option value="Double">{valueLabel('roomType', 'Double')}</option>
              <option value="Shared">{valueLabel('roomType', 'Shared')}</option>
            </select>
          </Field>
          <Field label={t('rooms.branch')}>
            <input className={inputClass} value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })} placeholder={t('rooms.branchPlaceholder')} />
          </Field>
          <Field label={t('rooms.notesOptional')}>
            <textarea className={inputClass} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} />
          </Field>
          {editing && form.beds < occupantsForRoom(editing.id, students, guests).length && (
            <p className="text-xs text-error mb-3">
              {t('rooms.tooFewBeds', { count: form.beds })}
            </p>
          )}
          <button type="submit" disabled={createMut.isPending || updateMut.isPending} className="w-full py-3 bg-primary text-on-primary rounded-full font-label-md text-label-md mt-2">
            {editing ? t('common.saveChanges') : t('dashboard.addRoom')}
          </button>
        </form>
      </Modal>
    </AppLayout>
  );
}

function StatBlock({ label, value, tone = 'text-on-surface' }: { label: string; value: number; tone?: string }) {
  return (
    <div className="bg-surface-card rounded-xl px-4 py-3 custom-shadow flex-1 min-w-[100px]">
      <p className="font-label-md text-label-md text-on-surface-variant uppercase">{label}</p>
      <p className={`font-currency-display text-headline-md ${tone}`}>{value}</p>
    </div>
  );
}
