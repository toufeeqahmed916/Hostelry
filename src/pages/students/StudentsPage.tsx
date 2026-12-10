import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import EmptyState, { EmptyAction } from '../../components/ui/EmptyState';
import { SkeletonList } from '../../components/ui/Skeleton';
import AppLayout from '../../components/layout/AppLayout';
import { useAuth } from '../../contexts/AuthContext';
import { getAllStudents, reactivateStudent, updateStudent, type StudentInput } from '../../lib/tenants';
import { getAllPayments, refreshRentRows, refreshRentRowsDaily, syncCurrentMonthRentIfUnpaid } from '../../lib/payments';
import { getAllRooms } from '../../lib/rooms';
import { getAllGuests } from '../../lib/guests';
import { isDueYet } from '../../domain/rentCycle';
import { computeIncomeAndPending, getCurrentPeriod } from '../../domain/period';
import { toLocalPhone } from '../../domain/validation';
import type { Student } from '../../types';
import StudentCard from './StudentCard';
import StudentFormModal from './StudentFormModal';
import AddTenantWizard, { type NewTenant } from './AddTenantWizard';
import { addTenant } from '../../lib/newTenant';
import { useReceipts } from '../../hooks/useReceipts';
import StudentStats from './StudentStats';
import StudentTableRow from './StudentTableRow';

type Filter = 'all' | 'active' | 'inactive' | 'paid' | 'unpaid';
const FILTERS: Filter[] = ['all', 'active', 'inactive', 'paid', 'unpaid'];

export default function StudentsPage() {
  const { hostel } = useAuth();
  const { t } = useTranslation();
  const hostelId = hostel!.id;
  const qc = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [initialRoomId, setInitialRoomId] = useState<string | undefined>();
  const [initialBed, setInitialBed] = useState<string | undefined>();
  const [wizardOpen, setWizardOpen] = useState(false);
  const receipts = useReceipts();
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

  // Rent rows are made by the nightly database job; this is a once-a-day safety net.
  useEffect(() => {
    refreshRentRowsDaily(hostelId)
      .then((ran) => {
        if (ran) qc.invalidateQueries({ queryKey: ['payments-all', hostelId] });
      })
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

  const addMut = useMutation({
    mutationFn: (v: NewTenant) => addTenant(hostelId, v),
    onSuccess: (res, v) => {
      qc.invalidateQueries({ queryKey: ['students', hostelId] });
      qc.invalidateQueries({ queryKey: ['payments-all', hostelId] });
      qc.invalidateQueries({ queryKey: ['deposits', hostelId] });
      setWizardOpen(false);
      if (res.total > 0) {
        const room = rooms.find((r) => r.id === v.student.roomId);
        const student: Student = { ...v.student, id: res.id, hostelId, active: true, roomName: room?.name, createdAt: '' };
        void receipts.issue({
          student, kind: res.kind, lines: res.lines, amount: res.total, balance: 0,
          month: res.firstMonth?.month, year: res.firstMonth?.year, paymentId: res.paymentId, payMode: v.mode, tid: v.tid,
        });
      }
    },
    meta: { successMessage: t('tenants.saved') },
  });

  const saveMut = useMutation({
    mutationFn: async (values: Omit<StudentInput, 'active'>) => {
      if (!editing) return;
      await updateStudent(editing.id, values);
      if (values.rent !== editing.rent) await syncCurrentMonthRentIfUnpaid(hostelId, editing.id, month, year, values.rent);
      // A tenant who joined earlier gets their rent rows straight away, not tonight.
      await refreshRentRows(hostelId).catch(() => undefined);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['students', hostelId] });
      qc.invalidateQueries({ queryKey: ['payments-all', hostelId] });
      setModalOpen(false);
    },
    meta: { successMessage: t('tenants.saved') },
  });
  const invalidateStudents = () => qc.invalidateQueries({ queryKey: ['students', hostelId] });
  const reactivateMut = useMutation({
    mutationFn: async (id: string) => {
      await reactivateStudent(id);
      await refreshRentRows(hostelId).catch(() => undefined);
    },
    onSuccess: () => {
      invalidateStudents();
      qc.invalidateQueries({ queryKey: ['payments-all', hostelId] });
    },
    meta: { successMessage: t('tenants.reactivated') },
  });

  const openForm = (student: Student | null, roomId?: string, bed?: string) => {
    if (!student) {
      setInitialRoomId(roomId);
      setInitialBed(bed);
      setWizardOpen(true);
      return;
    }
    setEditing(student);
    setModalOpen(true);
  };
  // Leaving goes through checkout on the tenant's page (deposit settlement).
  const handleDeactivate = (s: Student) => navigate(`/students/${s.id}`, { state: { checkout: true } });

  // Deep links from Rooms ("add student to this room") and the detail page ("edit").
  useEffect(() => {
    const state = location.state as { openAdd?: boolean; openAddForRoom?: string; bed?: string; openEditFor?: string } | null;
    if (state?.openAdd) {
      openForm(null);
      window.history.replaceState({}, '');
    } else if (state?.openAddForRoom) {
      openForm(null, state.openAddForRoom, state.bed);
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
      title={t('nav.tenants')}
      search={search}
      onSearchChange={setSearch}
      searchPlaceholder={t('tenants.searchPlaceholder')}
      actions={
        <button onClick={() => openForm(null)} className="px-4 py-2.5 bg-on-chrome text-chrome rounded-lg font-label-md text-label-md flex items-center gap-2 whitespace-nowrap">
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
          {t('common.add')}
        </button>
      }
    >
      <StudentStats activeCount={activeStudents.length} occupancyPct={occupancyPct} pendingAmount={pendingAmount} />

      <div className="bg-surface-container rounded-full p-1 flex items-center gap-1 w-fit overflow-x-auto no-scrollbar max-w-full">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-5 py-2 rounded-full text-body-sm font-semibold shrink-0 transition-all ${filter === f ? 'bg-on-surface text-surface' : 'text-on-surface-variant hover:bg-surface-container-high'}`}
          >
            {t(`common.${f}`)}
          </button>
        ))}
      </div>

      {studentsQ.isLoading && <SkeletonList rows={5} />}
      {!studentsQ.isLoading && students.length === 0 && (
        q ? (
          <EmptyState icon="search_off" title={t('tenants.noMatch')} />
        ) : allStudents.length === 0 ? (
          <EmptyState
            icon="group_add"
            title={t('tenants.emptyTitle')}
            message={t('tenants.emptyMessage')}
            action={<EmptyAction label={t('dashboard.addTenant')} onClick={() => openForm(null)} />}
          />
        ) : (
          <EmptyState icon="filter_list_off" title={t('tenants.noneInFilter', { filter: t(`common.${filter}`) })} />
        )
      )}

      {students.length > 0 && (
        <div className="hidden md:block bg-surface-card rounded-xl custom-shadow overflow-hidden">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="bg-surface-container-low border-b border-border-subtle text-on-surface-variant font-label-md text-[11px] tracking-wider">
                <th className="px-5 py-4 font-semibold uppercase">{t('common.name')}</th>
                <th className="px-5 py-4 font-semibold uppercase">{t('tenants.roomBed')}</th>
                <th className="px-5 py-4 font-semibold uppercase">{t('tenants.monthlyRent')}</th>
                <th className="px-5 py-4 font-semibold uppercase">{t('common.status')}</th>
                <th className="px-5 py-4 text-end font-semibold uppercase">{t('common.actions')}</th>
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
      <AddTenantWizard
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        initialRoomId={initialRoomId}
        initialBed={initialBed}
        rooms={rooms}
        students={allStudents}
        guests={guests}
        submitting={addMut.isPending}
        onSubmit={(v) => addMut.mutate(v)}
      />
    </AppLayout>
  );
}
