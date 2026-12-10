import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import AppLayout from '../../components/layout/AppLayout';
import Modal from '../../components/ui/Modal';
import { Badge, Field, inputClass } from '../../components/ui/Field';
import { useAuth } from '../../contexts/AuthContext';
import {
  createStudent, deactivateStudent, reactivateStudent,
  getAllGuests, getAllPayments, getAllRooms, getAllStudents, getPaymentForMonth, recordPartialPayment, updateStudent,
  syncCurrentMonthRentIfUnpaid,
} from '../../lib/db';
import PartialPaymentModal from '../../components/PartialPaymentModal';
import { backfillHistoricalPayments, isDueYet, isPaymentOverdue } from '../../utils/paymentCycle';
import { formatPKR, formatDate, monthName } from '../../utils/format';
import { Student } from '../../types';
import { availableBedsForRoom, occupantsForRoom } from '../../utils/beds';
import { buildWhatsAppLink, rentReminderMessage } from '../../utils/whatsapp';
import { computeIncomeAndPending, getCurrentPeriod } from '../../utils/period';

type Filter = 'all' | 'active' | 'inactive' | 'paid' | 'unpaid';

const emptyForm = {
  name: '', cnic: '', phone: '', roomId: '', bed: '', rent: 0, joinDate: new Date().toISOString().slice(0, 10),
  payMethod: 'Cash' as Student['payMethod'], notes: '',
};

export default function StudentsPage() {
  const { hostel } = useAuth();
  const hostelId = hostel!.id;
  const qc = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');

  const { month, year } = getCurrentPeriod();

  useEffect(() => {
    backfillHistoricalPayments(hostelId);
  }, [hostelId]);

  const roomsQ = useQuery({ queryKey: ['rooms', hostelId], queryFn: () => getAllRooms(hostelId) });
  const studentsQ = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) });
  const guestsQ = useQuery({ queryKey: ['guests', hostelId], queryFn: () => getAllGuests(hostelId) });
  const paymentsAllQ = useQuery({ queryKey: ['payments-all', hostelId], queryFn: () => getAllPayments(hostelId) });
  const rooms = roomsQ.data ?? [];
  const allStudents = studentsQ.data ?? [];
  const guests = guestsQ.data ?? [];
  const paymentsAll = paymentsAllQ.data ?? [];

  // Paid/unpaid filters need this month's payment status per student —
  // fetched once here so the filter can use it without a hook-per-row.
  const paymentStatusQ = useQuery({
    queryKey: ['payment-status-all', hostelId, month, year],
    queryFn: async () => {
      const entries = await Promise.all(
        allStudents.filter((s) => s.active).map(async (s) => {
          const paid = (await getPaymentForMonth(hostelId, s.id, month, year))?.paid ?? false;
          const status: 'paid' | 'unpaid' | 'upcoming' = paid ? 'paid' : isDueYet(s.joinDate, month, year) ? 'unpaid' : 'upcoming';
          return [s.id, status] as const;
        })
      );
      return Object.fromEntries(entries) as Record<string, 'paid' | 'unpaid' | 'upcoming'>;
    },
    enabled: allStudents.length > 0,
  });
  const paymentStatus = paymentStatusQ.data ?? {};

  const students = allStudents
    .filter((s) => {
      if (filter === 'active') return s.active;
      if (filter === 'inactive') return !s.active;
      if (filter === 'paid') return s.active && paymentStatus[s.id] === 'paid';
      if (filter === 'unpaid') return s.active && paymentStatus[s.id] === 'unpaid';
      return true;
    })
    .filter((s) => {
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        (s.roomName ?? '').toLowerCase().includes(q) ||
        s.bed.toLowerCase().includes(q) ||
        (s.phone ?? '').includes(q)
      );
    });

  const invalidate = () => qc.invalidateQueries({ queryKey: ['students', hostelId] });

  const createMut = useMutation({
    mutationFn: () => createStudent(hostelId, { ...form, active: true }),
    onSuccess: () => { invalidate(); closeModal(); },
  });
  const updateMut = useMutation({
    mutationFn: async () => {
      await updateStudent(editing!.id, form);
      if (editing && form.rent !== editing.rent) {
        await syncCurrentMonthRentIfUnpaid(hostelId, editing.id, month, year, form.rent);
      }
    },
    onSuccess: () => {
      invalidate();
      qc.invalidateQueries({ queryKey: ['payment', editing?.id, month, year] });
      qc.invalidateQueries({ queryKey: ['payments-all', hostelId] });
      closeModal();
    },
  });
  const deactivateMut = useMutation({ mutationFn: (id: string) => deactivateStudent(id), onSuccess: invalidate });
  const reactivateMut = useMutation({ mutationFn: (id: string) => reactivateStudent(id), onSuccess: invalidate });

  const openAdd = () => { setEditing(null); setForm(emptyForm); setModalOpen(true); };
  const openEdit = (s: Student) => {
    setEditing(s);
    setForm({ name: s.name, cnic: s.cnic ?? '', phone: s.phone ?? '', roomId: s.roomId, bed: s.bed, rent: s.rent, joinDate: s.joinDate, payMethod: s.payMethod, notes: s.notes ?? '' });
    setModalOpen(true);
  };
  const closeModal = () => setModalOpen(false);

  useEffect(() => {
    const state = location.state as any;
    const roomId = state?.openAddForRoom;
    if (roomId) {
      setEditing(null);
      setForm({ ...emptyForm, roomId });
      setModalOpen(true);
      window.history.replaceState({}, '');
    } else if (state?.openEditFor) {
      const s = allStudents.find((st) => st.id === state.openEditFor);
      if (s) {
        openEdit(s);
        window.history.replaceState({}, '');
      }
    }
  }, [location.state, allStudents]);

  const selectedRoom = rooms.find((r) => r.id === form.roomId);
  const availableBeds = selectedRoom
    ? availableBedsForRoom(selectedRoom.beds, occupantsForRoom(selectedRoom.id, allStudents, guests), editing?.roomId === selectedRoom.id ? editing.bed : undefined)
    : [];

  const selectRoom = (roomId: string) => setForm((f) => ({ ...f, roomId, bed: '' }));

  const filters: { key: Filter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'active', label: 'Active' },
    { key: 'inactive', label: 'Inactive' },
    { key: 'paid', label: 'Paid' },
    { key: 'unpaid', label: 'Unpaid' },
  ];

  // Same stats shown on the Dashboard, surfaced here too.
  const activeStudents = allStudents.filter((s) => s.active);
  const totalBeds = rooms.reduce((s, r) => s + r.beds, 0);
  const activeGuestCount = guests.filter((g) => g.active).length;
  const occupancyPct = totalBeds > 0 ? Math.round(((activeStudents.length + activeGuestCount) / totalBeds) * 100) : 0;
  const { pendingAmount } = computeIncomeAndPending(allStudents, paymentsAll, guests, null);

  return (
    <AppLayout
      title="Students"
      search={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search name, room, phone…"
      actions={
        <button onClick={openAdd} className="px-4 py-2.5 bg-white text-black rounded-lg font-label-md text-label-md flex items-center gap-2 whitespace-nowrap">
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
          Add Student
        </button>
      }
    >
      {/* Bento stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-card-gap">
        <div className="bg-surface-card rounded-xl p-md custom-shadow flex flex-col justify-between">
          <div className="w-10 h-10 rounded-lg bg-primary-container flex items-center justify-center text-on-primary-container">
            <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>group</span>
          </div>
          <div className="mt-3">
            <p className="font-currency-display text-currency-display">{activeStudents.length}</p>
            <p className="font-label-md text-label-md text-on-surface-variant uppercase opacity-70">Students</p>
          </div>
        </div>
        <div className="bg-surface-card rounded-xl p-md custom-shadow flex flex-col items-center justify-center gap-2">
          <div className="relative w-20 h-20 flex items-center justify-center">
            <svg viewBox="0 0 96 96" className="w-full h-full -rotate-90">
              <circle cx="48" cy="48" r="40" fill="none" stroke="#e4e2e2" strokeWidth="8" />
              <circle cx="48" cy="48" r="40" fill="none" stroke="#1c1c1c" strokeWidth="8" strokeDasharray={`${occupancyPct * 2.513} 251.3`} strokeLinecap="round" />
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className="font-semibold text-[20px]">{occupancyPct}%</span>
              <span className="text-[9px] font-label-md opacity-60">OCC.</span>
            </div>
          </div>
        </div>
        <div className="bg-primary text-on-primary rounded-xl p-md custom-shadow flex flex-col justify-between">
          <div className="flex items-center justify-between opacity-70">
            <span className="font-label-md text-label-md tracking-widest">OUTSTANDING</span>
            <span className="material-symbols-outlined" style={{ fontSize: 20 }}>account_balance_wallet</span>
          </div>
          <div className="mt-3">
            <p className="font-currency-display text-currency-display">{formatPKR(pendingAmount)}</p>
          </div>
        </div>
      </div>

      {/* Filter pills */}
      <div className="bg-surface-container rounded-full p-1 flex items-center gap-1 w-fit overflow-x-auto no-scrollbar max-w-full">
        {filters.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`px-5 py-2 rounded-full text-body-sm font-semibold shrink-0 transition-all ${filter === f.key ? 'bg-on-surface text-surface' : 'text-on-surface-variant hover:bg-surface-container-high'}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {studentsQ.isLoading && <p className="text-body-sm text-on-surface-variant">Loading students…</p>}
      {!studentsQ.isLoading && students.length === 0 && (
        <div className="bg-surface-card rounded-xl p-lg text-center custom-shadow">
          <p className="text-body-sm text-on-surface-variant">No {filter === 'all' ? '' : filter} students{filter === 'all' ? ' yet' : ''}.</p>
        </div>
      )}

      {/* Desktop table */}
      {students.length > 0 && (
        <div className="hidden md:block bg-surface-card rounded-xl custom-shadow overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low border-b border-border-subtle text-on-surface-variant font-label-md text-[11px] tracking-wider">
                <th className="px-5 py-4 font-semibold uppercase">Student Name</th>
                <th className="px-5 py-4 font-semibold uppercase">Room / Bed</th>
                <th className="px-5 py-4 font-semibold uppercase">Monthly Amount</th>
                <th className="px-5 py-4 font-semibold uppercase">Status</th>
                <th className="px-5 py-4 text-right font-semibold uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {students.map((s) => (
                <StudentTableRow
                  key={s.id}
                  student={s}
                  hostelId={hostelId}
                  month={month}
                  year={year}
                  onView={() => navigate(`/students/${s.id}`)}
                  onEdit={() => openEdit(s)}
                  onDeactivate={() => deactivateMut.mutate(s.id)}
                  onReactivate={() => reactivateMut.mutate(s.id)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Mobile card list */}
      <div className="md:hidden space-y-3">
        {students.map((s) => (
          <StudentRow
            key={s.id}
            student={s}
            hostelId={hostelId}
            month={month}
            year={year}
            onView={() => navigate(`/students/${s.id}`)}
            onEdit={() => openEdit(s)}
            onDeactivate={() => deactivateMut.mutate(s.id)}
            onReactivate={() => reactivateMut.mutate(s.id)}
          />
        ))}
      </div>

      <Modal open={modalOpen} onClose={closeModal} title={editing ? 'Edit student' : 'Add New Student'}>
        <form onSubmit={(e) => { e.preventDefault(); editing ? updateMut.mutate() : createMut.mutate(); }}>
          <Field label="Full name">
            <input required className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Enter student's name" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="CNIC (optional)">
              <input className={inputClass} value={form.cnic} onChange={(e) => setForm({ ...form, cnic: e.target.value })} placeholder="00000-0000000-0" />
            </Field>
            <Field label="Phone (optional)">
              <input className={inputClass} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="0300-0000000" />
            </Field>
          </div>
          <Field label="Join date">
            <input required type="date" className={inputClass} value={form.joinDate} onChange={(e) => setForm({ ...form, joinDate: e.target.value })} />
          </Field>
          <p className="text-xs text-on-surface-variant -mt-2 mb-3">Rent will be due on this day each month.</p>

          <p className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Placement details</p>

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
                <p className="text-body-sm text-error">This room is fully occupied — pick another room or free up a bed.</p>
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

          <div className="grid gap-3 mt-3">
            <Field label="Monthly rent (PKR)">
              <input required type="number" min={0} className={inputClass} value={form.rent} onChange={(e) => setForm({ ...form, rent: Number(e.target.value) })} />
            </Field>
          </div>

          <button
            type="submit"
            disabled={createMut.isPending || updateMut.isPending || !form.roomId || !form.bed}
            className="w-full py-3.5 bg-primary text-on-primary rounded-full font-body-lg text-body-lg font-bold disabled:opacity-50 mt-2"
          >
            {editing ? 'Save changes' : 'Add Student'}
          </button>
        </form>
      </Modal>
    </AppLayout>
  );
}

// Shared payment-fetching + derived state for a single student row —
// used by both the desktop table row, the mobile card, and StudentDetailPage.
export function useStudentPaymentInfo(student: Student, hostelId: string, month: number, year: number) {
  const qc = useQueryClient();
  const paymentQ = useQuery({
    queryKey: ['payment', student.id, month, year],
    queryFn: () => getPaymentForMonth(hostelId, student.id, month, year),
  });
  const payment = paymentQ.data;

  const payMut = useMutation({
    mutationFn: (vars: { collected: number; promiseDate: string | null }) =>
      recordPartialPayment(hostelId, student.id, month, year, payment!.amount, vars.collected, new Date().toISOString().slice(0, 10), vars.promiseDate),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payment', student.id, month, year] }),
  });

  const overdue = payment ? isPaymentOverdue(student.joinDate, month, year, payment.paid) : false;
  const dueYet = isDueYet(student.joinDate, month, year);
  const isPartiallyPaid = !!payment && !payment.paid && payment.paidAmount > 0;
  const reminderLink = payment && !payment.paid
    ? buildWhatsAppLink(student.phone, rentReminderMessage(student.name, payment.amount - payment.paidAmount, monthName(month), year))
    : null;

  return { payment, payMut, overdue, dueYet, isPartiallyPaid, reminderLink };
}

function StudentTableRow({
  student, hostelId, month, year, onView, onEdit, onDeactivate, onReactivate,
}: {
  student: Student; hostelId: string; month: number; year: number;
  onView: () => void; onEdit: () => void; onDeactivate: () => void; onReactivate: () => void;
}) {
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; openUp: boolean } | null>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const { payment, payMut, overdue, dueYet, isPartiallyPaid, reminderLink } = useStudentPaymentInfo(student, hostelId, month, year);

  const toggleMenu = () => {
    if (!menuOpen && menuBtnRef.current) {
      const rect = menuBtnRef.current.getBoundingClientRect();
      const menuHeight = 220;
      const openUp = window.innerHeight - rect.bottom < menuHeight;
      setMenuPos({
        top: openUp ? rect.top - 4 : rect.bottom + 4,
        left: rect.right - 192,
        openUp,
      });
    }
    setMenuOpen((o) => !o);
  };

  return (
    <tr className="hover:bg-surface-container-low transition-colors group h-16">
      <td className="px-5 py-3 cursor-pointer" onClick={onView}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-on-surface text-surface flex items-center justify-center font-bold text-sm shrink-0">
            {student.name[0]?.toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-body-md text-on-surface truncate">{student.name}</p>
            <p className="text-[11px] text-on-surface-variant">{student.active ? `Joined ${formatDate(student.joinDate)}` : `Left ${student.leftMonth}/${student.leftYear}`}</p>
          </div>
        </div>
      </td>
      <td className="px-5 py-3 text-body-md cursor-pointer" onClick={onView}>{student.roomName ?? '–'} · Bed {student.bed}</td>
      <td className="px-5 py-3 font-semibold text-body-md cursor-pointer" onClick={onView}>{formatPKR(student.rent)}</td>
      <td className="px-5 py-3">
        {student.active ? (
          payment?.paid ? (
            <Badge tone="success">Paid</Badge>
          ) : isPartiallyPaid ? (
            <Badge tone="amber">Partial</Badge>
          ) : overdue ? (
            <Badge tone="error">Overdue</Badge>
          ) : dueYet ? (
            <Badge tone="amber">Unpaid</Badge>
          ) : (
            <Badge tone="neutral">Upcoming</Badge>
          )
        ) : (
          <Badge tone="neutral">Inactive</Badge>
        )}
      </td>
      <td className="px-5 py-3 text-right relative">
        <button ref={menuBtnRef} onClick={toggleMenu} className="p-2 rounded-lg hover:bg-surface-container transition-colors text-on-surface-variant">
          <span className="material-symbols-outlined" style={{ fontSize: 20 }}>more_vert</span>
        </button>
        {menuOpen && menuPos && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
            <div
              className="fixed z-20 bg-surface-card border border-border-subtle rounded-lg custom-shadow-lg py-1 w-48 text-left"
              style={{ top: menuPos.top, left: menuPos.left, transform: menuPos.openUp ? 'translateY(-100%)' : undefined }}
            >
              {student.active && payment && !payment.paid && (
                <button
                  onClick={() => { setPayModalOpen(true); setMenuOpen(false); }}
                  className="w-full text-left px-4 py-2.5 text-body-sm hover:bg-surface-container-low flex items-center gap-2"
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }}>payments</span>
                  {isPartiallyPaid ? 'Collect rest' : 'Mark paid'}
                </button>
              )}
              {reminderLink && (
                <a
                  href={reminderLink}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setMenuOpen(false)}
                  className="w-full text-left px-4 py-2.5 text-body-sm hover:bg-surface-container-low flex items-center gap-2 text-success-green"
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }}>chat</span>
                  WhatsApp reminder
                </a>
              )}
              <button onClick={() => { onEdit(); setMenuOpen(false); }} className="w-full text-left px-4 py-2.5 text-body-sm hover:bg-surface-container-low flex items-center gap-2">
                <span className="material-symbols-outlined" style={{ fontSize: 18 }}>edit</span>
                Edit
              </button>
              {student.active ? (
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    if (window.confirm(`Mark ${student.name} as left? Their payment history stays intact forever — you can reactivate them any time.`)) onDeactivate();
                  }}
                  className="w-full text-left px-4 py-2.5 text-body-sm hover:bg-surface-container-low flex items-center gap-2 text-error"
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }}>logout</span>
                  Mark as left
                </button>
              ) : (
                <button onClick={() => { onReactivate(); setMenuOpen(false); }} className="w-full text-left px-4 py-2.5 text-body-sm hover:bg-surface-container-low flex items-center gap-2">
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }}>login</span>
                  Reactivate
                </button>
              )}
            </div>
          </>
        )}
      </td>

      {payment && (
        <PartialPaymentModal
          open={payModalOpen}
          onClose={() => setPayModalOpen(false)}
          studentName={student.name}
          amount={payment.amount - payment.paidAmount}
          carriedAmount={payment.carriedAmount}
          submitting={payMut.isPending}
          onSubmit={(collected, promiseDate) => payMut.mutate({ collected: payment.paidAmount + collected, promiseDate })}
        />
      )}
    </tr>
  );
}

function StudentRow({
  student, hostelId, month, year, onView, onEdit, onDeactivate, onReactivate,
}: {
  student: Student; hostelId: string; month: number; year: number;
  onView: () => void; onEdit: () => void; onDeactivate: () => void; onReactivate: () => void;
}) {
  const [payModalOpen, setPayModalOpen] = useState(false);
  const { payment, payMut, overdue, dueYet, isPartiallyPaid, reminderLink } = useStudentPaymentInfo(student, hostelId, month, year);

  return (
    <div className="bg-surface-card rounded-xl p-md custom-shadow flex flex-col sm:flex-row sm:items-center gap-3">
      <button onClick={onView} className="flex items-center gap-3 flex-1 min-w-0 text-left">
        <div className="w-10 h-10 rounded-full bg-on-surface text-surface flex items-center justify-center font-semibold flex-shrink-0">
          {student.name[0]?.toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-body-lg text-body-lg truncate">{student.name}</p>
          <p className="text-xs text-on-surface-variant">
            {student.roomName ?? 'No room'} · {student.bed} · {formatPKR(student.rent)}/mo · joined {formatDate(student.joinDate)}
          </p>
          {isPartiallyPaid && (
            <p className="text-xs text-pending-amber font-medium mt-0.5">
              {formatPKR(payment!.paidAmount)} paid of {formatPKR(payment!.amount)} — {formatPKR(payment!.amount - payment!.paidAmount)} remaining
              {payment!.promiseDate ? ` · promised ${formatDate(payment!.promiseDate)}` : ''}
            </p>
          )}
        </div>
      </button>
      <div className="flex items-center gap-2 flex-wrap">
        {student.active && (payment?.paid ? (
          <Badge tone="success">Paid this month</Badge>
        ) : isPartiallyPaid ? (
          <Badge tone="amber">Partially paid</Badge>
        ) : overdue ? (
          <Badge tone="error">Overdue</Badge>
        ) : dueYet ? (
          <Badge tone="amber">Pending</Badge>
        ) : (
          <Badge tone="neutral">Upcoming</Badge>
        ))}
        {!student.active && <Badge tone="neutral">Left {student.leftMonth}/{student.leftYear}</Badge>}
        {student.active && payment && !payment.paid && (
          <>
            <button onClick={() => setPayModalOpen(true)} className="px-3 py-1.5 rounded-full bg-primary text-on-primary text-xs font-semibold">
              {isPartiallyPaid ? 'Collect rest' : 'Mark paid'}
            </button>
            {reminderLink && (
              <a href={reminderLink} target="_blank" rel="noreferrer" title="Send WhatsApp reminder" className="p-1.5 rounded-full bg-success-green/10 hover:bg-success-green/20">
                <span className="material-symbols-outlined text-success-green" style={{ fontSize: 18 }}>chat</span>
              </a>
            )}
          </>
        )}
        <button onClick={onEdit} className="p-1.5 rounded-full hover:bg-surface-container">
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>edit</span>
        </button>
        {student.active ? (
          <button
            onClick={() => { if (window.confirm(`Mark ${student.name} as left? Their payment history stays intact forever — you can reactivate them any time.`)) onDeactivate(); }}
            className="p-1.5 rounded-full hover:bg-surface-container"
            title="Mark as left"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>logout</span>
          </button>
        ) : (
          <button onClick={onReactivate} className="p-1.5 rounded-full hover:bg-surface-container" title="Reactivate">
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>login</span>
          </button>
        )}
      </div>

      {payment && (
        <PartialPaymentModal
          open={payModalOpen}
          onClose={() => setPayModalOpen(false)}
          studentName={student.name}
          amount={payment.amount - payment.paidAmount}
          carriedAmount={payment.carriedAmount}
          submitting={payMut.isPending}
          onSubmit={(collected, promiseDate) => payMut.mutate({ collected: payment.paidAmount + collected, promiseDate })}
        />
      )}
    </div>
  );
}