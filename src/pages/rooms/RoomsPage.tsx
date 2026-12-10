import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
    meta: { successMessage: 'Room added' },
  });

  const updateMut = useMutation({
    mutationFn: () => updateRoom(editing!.id, { ...form, name: form.name.trim() }),
    onSuccess: () => { invalidate(); closeModal(); },
    meta: { successMessage: 'Room updated' },
  });

  const deleteMut = useMutation({ mutationFn: (id: string) => deleteRoom(id), onSuccess: invalidate, meta: { successMessage: 'Room deleted' } });

  const handleDelete = async (room: Room) => {
    const occupants = occupantsForRoom(room.id, students, guests);
    if (occupants.length > 0) {
      toast.error(`${room.name} still has ${occupants.length} occupant(s). Move or check them out before deleting this room.`);
      return;
    }
    if (await confirm({ title: `Delete ${room.name}?`, message: 'This cannot be undone.', danger: true })) deleteMut.mutate(room.id);
  };

  const submit = () => {
    const occupied = editing ? occupantsForRoom(editing.id, students, guests).length : 0;
    const name = form.name.trim().toLowerCase();
    const errs = collectErrors({
      name:
        validateRequired(form.name, 'Room name') ??
        (rooms.some((r) => r.id !== editing?.id && r.name.trim().toLowerCase() === name) ? 'A room with this name already exists' : null),
      beds: !Number.isInteger(form.beds) || form.beds < 1
        ? 'Enter at least 1 bed'
        : form.beds > 26
          ? 'A room can have at most 26 beds'
          : form.beds < occupied
            ? `${occupied} people live here, so beds cannot be less than ${occupied}`
            : null,
      floor: Number.isInteger(form.floor) && form.floor >= 0 ? null : 'Floor must be 0 (ground) or higher',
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
      title="Rooms"
      actions={
        <button onClick={openAdd} className="px-4 py-2.5 bg-white text-black rounded-lg font-label-md text-label-md flex items-center gap-2 whitespace-nowrap">
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
          New Room
        </button>
      }
    >
      <p className="text-body-sm text-on-surface-variant -mt-2">Real-time occupancy tracking.</p>

      <section className="flex flex-wrap gap-card-gap">
        <StatBlock label="Total" value={rooms.length} />
        <StatBlock label="Occ." value={occupiedBeds} tone="text-success-green" />
        <StatBlock label="Vacant" value={vacantBeds} />
        <StatBlock label="Guests" value={activeGuestCount} tone="text-pending-amber" />
      </section>

      <div className="relative">
        <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant">search</span>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search rooms…"
          className="w-full pl-11 pr-4 py-3 bg-surface-container-low rounded-full border-none focus:ring-2 focus:ring-primary font-body-sm text-body-sm"
        />
      </div>

      {roomsQ.isLoading && <p className="text-body-sm text-on-surface-variant">Loading rooms…</p>}
      {!roomsQ.isLoading && filteredRooms.length === 0 && (
        <div className="bg-surface-card rounded-xl p-lg text-center custom-shadow">
          <p className="text-body-sm text-on-surface-variant">
            {rooms.length === 0 ? 'No rooms yet. Add your first room to get started.' : 'No rooms match your search.'}
          </p>
        </div>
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
                    {room.type} · Floor {room.floor}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${vacant > 0 ? 'bg-success-green/10 text-success-green' : 'bg-surface-container text-on-surface-variant'}`}>
                    {vacant} vacant
                  </span>
                  <button onClick={(e) => { e.stopPropagation(); openEdit(room); }} className="p-1.5 rounded-full hover:bg-surface-container">
                    <span className="material-symbols-outlined" style={{ fontSize: 18 }}>edit</span>
                  </button>
                  <button onClick={(e) => { e.stopPropagation(); handleDelete(room); }} className="p-1.5 rounded-full hover:bg-surface-container">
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
                        Empty
                      </span>
                    );
                  }
                  return (
                    <span
                      key={bed}
                      className={`px-3 py-2 rounded-full text-xs font-semibold flex flex-col leading-tight ${
                        occ.type === 'guest' ? 'bg-pending-amber text-white' : 'bg-primary text-on-primary'
                      }`}
                    >
                      {occ.name}
                      {occ.type === 'guest' && <span className="text-[9px] opacity-80 font-medium uppercase">Guest</span>}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={modalOpen} onClose={closeModal} title={editing ? 'Edit room' : 'Add room'}>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <Field label="Room name" error={errors.name}>
            <input className={inputCls(errors.name)} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Room 101" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Beds" error={errors.beds}>
              <input type="number" inputMode="numeric" min={1} max={26} step={1} className={inputCls(errors.beds)} value={form.beds} onChange={(e) => setForm({ ...form, beds: Number(e.target.value) })} />
            </Field>
            <Field label="Floor" error={errors.floor} hint="0 = ground floor">
              <input type="number" inputMode="numeric" min={0} step={1} className={inputCls(errors.floor)} value={form.floor} onChange={(e) => setForm({ ...form, floor: Number(e.target.value) })} />
            </Field>
          </div>
          <Field label="Type">
            <select className={inputClass} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as Room['type'] })}>
              <option value="Single">Single</option>
              <option value="Double">Double</option>
              <option value="Shared">Shared</option>
            </select>
          </Field>
          <Field label="Branch">
            <input className={inputClass} value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })} placeholder="Main Branch" />
          </Field>
          <Field label="Notes (optional)">
            <textarea className={inputClass} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} />
          </Field>
          {editing && form.beds < occupantsForRoom(editing.id, students, guests).length && (
            <p className="text-xs text-error mb-3">
              This room currently has more occupants than {form.beds} bed(s) would allow — increase the bed count or move someone out first.
            </p>
          )}
          <button type="submit" disabled={createMut.isPending || updateMut.isPending} className="w-full py-3 bg-primary text-on-primary rounded-full font-label-md text-label-md mt-2">
            {editing ? 'Save changes' : 'Add room'}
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
