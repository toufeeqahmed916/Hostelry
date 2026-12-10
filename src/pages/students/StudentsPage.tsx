import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import AppLayout from '../../components/layout/AppLayout';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { useAuth } from '../../contexts/AuthContext';
import { createStudent, deactivateStudent, getAllStudents, reactivateStudent, updateStudent, type StudentInput } from '../../lib/tenants';
import { backfillHistoricalPayments, getAllPayments, syncCurrentMonthRentIfUnpaid } from '../../lib/payments';
import { getAllRooms } from '../../lib/rooms';
import { getAllGuests } from '../../lib/guests';
import { isDueYet } from '../../domain/rentCycle';
import { computeIncomeAndPending, getCurrentPeriod } from '../../domain/period';
import { toLocalPhone } from '../../domain/validation';
import type { Student } from '../../types';
import StudentCard from './StudentCard';
import StudentFormModal from './StudentFormModal';
import StudentStats from './StudentStats';
import StudentTableRow from './StudentTableRow';
import { confirmMarkLeft } from './useStudentPaymentInfo';

type Filter = 'all' | 'active' | 'inactive' | 'paid' | 'unpaid';
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'inactive', label: 'Inactive' },
  { key: 'paid', label: 'Paid' },
  { key: 'unpaid', label: 'Unpaid' },
];

export default function StudentsPage() {
  const { hostel } = useAuth();
  const hostelId = hostel!.id;
  const qc = useQueryClient();
  const confirm = useConfirm();
  const location = useLocation();
  const navigate = useNavigate();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [initialRoomId, setInitialRoomId] = useState<string | undefined>();
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const { month, year } = getCurrentPeriod();

  const roomsQ = useQuery({ queryKey: ['rooms', hostelId], queryFn: () => getAllRooms(hostelId) });
  const studentsQ = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) });
  const guestsQ = useQuery({ queryKey: ['guests', hostelId], queryFn: () => getAllGuests(hostelId) });
  const paymentsQ = useQuery({ queryKey: ['payments-all', hostelId], queryFn: () => getAllPayments(hostelId) });
  const rooms = roomsQ.data ?? [];
  const allStudents = studentsQ.data ?? [];
  const guests = guestsQ.data ?? [];
  const payments = paymentsQ.data ?? [];

  // Fill in any missing rent rows, then refresh. (Moves to a daily server job in Phase 2.)
  useEffect(() => {
    backfillHistoricalPayments(hostelId)
      .then(() => qc.invalidateQueries({ queryKey: ['payments-all', hostelId] }))
      .catch(() => undefined); // the list still works if this fails
  }, [hostelId, qc]);

  const thisMonthPaid = (s: Student) => payments.some((p) => p.studentId === s.id && p.month === month && p.year === year && p.paid);

  const q = search.trim().toLowerCase();
  const qDigits = q.replace(/\D/g, '') ? toLocalPhone(q) : '';
  const students = allStudents
    .filter((s) => {
      if (filter === 'active') return s.active;
      if (filter === 'inactive') return !s.active;
      if (filter === 'paid') return s.active && thisMonthPaid(s);
      if (filter === 'unpaid') return s.active && !thisMonthPaid(s) && isDueYet(s.joinDate, month, year);
      return true;
    })
    .filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        (s.roomName ?? '').toLowerCase().includes(q) ||
        s.bed.toLowerCase().includes(q) ||
        (!!qDigits && toLocalPhone(s.phone ?? '').includes(qDigits))
    );

  const saveMut = useMutation({
    mutationFn: async (values: Omit<StudentInput, 'active'>) => {
      if (!editing) return createStudent(hostelId, { ...values, active: true });
      await updateStudent(editing.id, values);
      if (values.rent !== editing.rent) await syncCurrentMonthRentIfUnpaid(hostelId, editing.id, month, year, values.rent);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['students', hostelId] });
      qc.invalidateQueries({ queryKey: ['payments-all', hostelId] });
      setModalOpen(false);
    },
    meta: { successMessage: 'Student saved' },
  });
  const invalidateStudents = () => qc.invalidateQueries({ queryKey: ['students', hostelId] });
  const deactivateMut = useMutation({ mutationFn: deactivateStudent, onSuccess: invalidateStudents, meta: { successMessage: 'Marked as left' } });
  const reactivateMut = useMutation({ mutationFn: reactivateStudent, onSuccess: invalidateStudents, meta: { successMessage: 'Student reactivated' } });

  const openForm = (student: Student | null, roomId?: string) => {
    setEditing(student);
    setInitialRoomId(roomId);
    setModalOpen(true);
  };
  const handleDeactivate = async (s: Student) => {
    if (await confirmMarkLeft(confirm, s.name)) deactivateMut.mutate(s.id);
  };

  // Deep links from Rooms ("add student to this room") and the detail page ("edit").
  useEffect(() => {
    const state = location.state as { openAddForRoom?: string; openEditFor?: string } | null;
    if (state?.openAddForRoom) {
      openForm(null, state.openAddForRoom);
      window.history.replaceState({}, '');
    } else if (state?.openEditFor) {
      const s = allStudents.find((st) => st.id === state.openEditFor);
      if (s) {
        openForm(s);
        window.history.replaceState({}, '');
      }
    }
  }, [location.state, allStudents]);

  const activeStudents = allStudents.filter((s) => s.active);
  const totalBeds = rooms.reduce((s, r) => s + r.beds, 0);
  const occupied = activeStudents.length + guests.filter((g) => g.active).length;
  const occupancyPct = totalBeds > 0 ? Math.round((occupied / totalBeds) * 100) : 0;
  const { pendingAmount } = computeIncomeAndPending(allStudents, payments, guests, null);

  const rowProps = (s: Student) => ({
    student: s,
    hostelId,
    month,
    year,
    onView: () => navigate(`/students/${s.id}`),
    onEdit: () => openForm(s),
    onDeactivate: () => handleDeactivate(s),
    onReactivate: () => reactivateMut.mutate(s.id),
  });

  return (
    <AppLayout
      title="Students"
      search={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search name, room, phone…"
      actions={
        <button onClick={() => openForm(null)} className="px-4 py-2.5 bg-white text-black rounded-lg font-label-md text-label-md flex items-center gap-2 whitespace-nowrap">
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
          Add Student
        </button>
      }
    >
      <StudentStats activeCount={activeStudents.length} occupancyPct={occupancyPct} pendingAmount={pendingAmount} />

      <div className="bg-surface-container rounded-full p-1 flex items-center gap-1 w-fit overflow-x-auto no-scrollbar max-w-full">
        {FILTERS.map((f) => (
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
          <p className="text-body-sm text-on-surface-variant">
            {q ? 'No students match your search.' : `No ${filter === 'all' ? '' : filter} students${filter === 'all' ? ' yet' : ''}.`}
          </p>
        </div>
      )}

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
              {students.map((s) => <StudentTableRow key={s.id} {...rowProps(s)} />)}
            </tbody>
          </table>
        </div>
      )}

      <div className="md:hidden space-y-3">
        {students.map((s) => <StudentCard key={s.id} {...rowProps(s)} />)}
      </div>

      <StudentFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editing={editing}
        initialRoomId={initialRoomId}
        rooms={rooms}
        students={allStudents}
        guests={guests}
        submitting={saveMut.isPending}
        onSubmit={(values) => saveMut.mutate(values)}
      />
    </AppLayout>
  );
}
