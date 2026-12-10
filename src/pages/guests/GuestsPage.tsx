import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import AppLayout from '../../components/layout/AppLayout';
import Modal from '../../components/ui/Modal';
import { Badge, Field, inputClass } from '../../components/ui/Field';
import { useAuth } from '../../contexts/AuthContext';
import { createGuest, getAllGuests, getAllRooms, getAllStudents } from '../../lib/db';
import { formatPKR, getInitials } from '../../utils/format';
import { getDaysRemaining } from '../../utils/dates';
import { availableBedsForRoom, occupantsForRoom } from '../../utils/beds';

type Filter = 'active' | 'past' | 'all';

const today = new Date().toISOString().slice(0, 10);
const emptyForm = { name: '', phone: '', cnic: '', roomId: '', bed: '', dailyRate: 0, days: 1, checkInDate: today, notes: '' };

export default function GuestsPage() {
  const { hostel } = useAuth();
  const hostelId = hostel!.id;
  const qc = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [filter, setFilter] = useState<Filter>('active');
const [search, setSearch] = useState('');

  useEffect(() => {
    const roomId = (location.state as any)?.openAddForRoom;
    if (roomId) {
      setForm({ ...emptyForm, roomId });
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
        totalAmount: Number(form.dailyRate) * Number(form.days),
        checkOutDate: checkOut.toISOString().slice(0, 10),
        active: true,
      });
    },
    onSuccess: () => { invalidate(); setModalOpen(false); setForm(emptyForm); },
  });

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
  title="Guests"
  search={search}
  onSearchChange={setSearch}
  searchPlaceholder="Search name, room, phone…"
      actions={
        <button onClick={() => setModalOpen(true)} className="px-4 py-2.5 bg-white text-black rounded-lg font-label-md text-label-md flex items-center gap-2 whitespace-nowrap">
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
          Add Guest
        </button>
      }
    >
      <div className="bg-primary text-on-primary rounded-2xl p-md custom-shadow">
        <p className="text-xs opacity-60 tracking-wide">TOTAL GUEST REVENUE</p>
        <p className="font-currency-display text-[28px] font-bold mt-1">{formatPKR(totalRevenue)}</p>
        <p className="text-xs opacity-60 mt-1.5">{activeCount} currently staying</p>
      </div>

      <div className="flex gap-2">
        {(['active', 'past', 'all'] as Filter[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-1.5 rounded-full text-body-sm font-semibold ${filter === f ? 'bg-primary text-on-primary' : 'bg-surface-container text-on-surface-variant'}`}
          >
            {f === 'active' ? 'Staying Now' : f === 'past' ? 'Checked Out' : 'All'}
          </button>
        ))}
      </div>

      {guestsQ.isLoading && <p className="text-body-sm text-on-surface-variant">Loading…</p>}
      {!guestsQ.isLoading && filtered.length === 0 && (
        <div className="bg-surface-card rounded-xl p-lg text-center custom-shadow">
          <p className="text-body-sm text-on-surface-variant">
            {guests.length === 0 ? 'No guests recorded yet. Add a short-stay guest to a vacant bed to get started.' : 'No guests match this filter.'}
          </p>
        </div>
      )}

      <div className="space-y-3">
        {filtered.map((g) => {
          const daysLeft = getDaysRemaining(g.checkOutDate);
          const overdue = g.active && daysLeft < 0;
          return (
            <button
              key={g.id}
              onClick={() => navigate(`/guests/${g.id}`)}
              className="w-full bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3 text-left hover:shadow-md transition-shadow"
            >
              <div className="w-11 h-11 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: g.active ? '#eff6ff' : '#f1edec' }}>
                <span className="font-bold text-sm" style={{ color: g.active ? '#3b82f6' : '#9ca3af' }}>{getInitials(g.name)}</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-body-lg text-body-lg truncate">{g.name}</p>
                <p className="text-xs text-on-surface-variant">{g.roomName ?? '–'} · {g.bed} · {g.days} day{g.days > 1 ? 's' : ''}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-body-sm font-bold mb-1">{formatPKR(g.totalAmount)}</p>
                {g.active ? (
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${overdue ? 'bg-error-container text-on-error-container' : 'bg-success-green/10 text-success-green'}`}>
                    {overdue ? `${Math.abs(daysLeft)}d OVERDUE` : daysLeft === 0 ? 'LAST DAY' : `${daysLeft}d LEFT`}
                  </span>
                ) : (
                  <Badge tone="neutral">Checked out</Badge>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add guest">
        <form onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }}>
          <Field label="Name">
            <input required className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Phone (optional)">
              <input className={inputClass} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </Field>
            <Field label="CNIC (optional)">
              <input className={inputClass} value={form.cnic} onChange={(e) => setForm({ ...form, cnic: e.target.value })} />
            </Field>
          </div>

          <div className="mb-3">
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1.5">Select room</label>
            {rooms.length === 0 && <p className="text-body-sm text-on-surface-variant">Add a room first.</p>}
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
              <label className="block font-label-md text-label-md text-on-surface-variant mb-1.5">Select bed</label>
              {availableBeds.length === 0 ? (
                <p className="text-body-sm text-error">This room is fully occupied — pick another room.</p>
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
            <Field label="Daily rate (PKR)">
              <input required type="number" min={0} className={inputClass} value={form.dailyRate} onChange={(e) => setForm({ ...form, dailyRate: Number(e.target.value) })} />
            </Field>
            <Field label="Number of days">
              <input required type="number" min={1} className={inputClass} value={form.days} onChange={(e) => setForm({ ...form, days: Number(e.target.value) })} />
            </Field>
          </div>
          <Field label="Check-in date">
            <input required type="date" className={inputClass} value={form.checkInDate} onChange={(e) => setForm({ ...form, checkInDate: e.target.value })} />
          </Field>
          <p className="text-xs text-on-surface-variant mb-3">
            Total: {formatPKR(Number(form.dailyRate) * Number(form.days))} — counted straight into this month's revenue, since guests pay in full at check-in.
          </p>
          <button type="submit" disabled={createMut.isPending || !form.roomId || !form.bed} className="w-full py-3 bg-primary text-on-primary rounded-full font-label-md text-label-md disabled:opacity-50">
            Add guest
          </button>
        </form>
      </Modal>
    </AppLayout>
  );
}
