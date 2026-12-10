import { getAllRooms } from '../../lib/rooms';
import { getAllStudents } from '../../lib/tenants';
import { getAllPayments } from '../../lib/payments';
import { getAllExpenses } from '../../lib/expenses';
import { getAllStaff, getSalaryPayments } from '../../lib/staff';
import { getAllGuests } from '../../lib/guests';
import { getDepositEntries } from '../../lib/deposits';

// Full data download, one CSV per list. Money in whole rupees, dates as YYYY-MM-DD.
type Cell = string | number | boolean | null | undefined;

export const EXPORTS = [
  { key: 'tenants', label: 'nav.tenants' },
  { key: 'rent', label: 'dataTools.rentPayments' },
  { key: 'deposits', label: 'deposit.title' },
  { key: 'rooms', label: 'nav.rooms' },
  { key: 'guests', label: 'nav.guests' },
  { key: 'expenses', label: 'dataTools.expenses' },
  { key: 'staff', label: 'nav.staff' },
  { key: 'salaries', label: 'dataTools.salaries' },
] as const;

export async function exportTable(key: string, hostelId: string): Promise<Cell[][]> {
  switch (key) {
    case 'tenants': {
      const list = await getAllStudents(hostelId);
      return [
        ['name', 'phone', 'cnic', 'father_name', 'guardian_phone', 'institute', 'home_address', 'room', 'bed', 'rent', 'join_date', 'active', 'left_month', 'left_year'],
        ...list.map((s) => [s.name, s.phone, s.cnic, s.fatherName, s.guardianPhone, s.institute, s.homeAddress, s.roomName, s.bed, s.rent, s.joinDate, s.active, s.leftMonth, s.leftYear]),
      ];
    }
    case 'rent': {
      const [list, students] = await Promise.all([getAllPayments(hostelId), getAllStudents(hostelId)]);
      const name = new Map(students.map((s) => [s.id, s.name]));
      return [
        ['tenant', 'month', 'year', 'amount', 'collected', 'paid', 'carried_from_before', 'paid_date', 'paid_by', 'tid'],
        ...list.map((p) => [name.get(p.studentId) ?? p.studentName, p.month, p.year, p.amount, p.paidAmount, p.paid, p.carriedAmount, p.paidDate, p.payMode, p.tid]),
      ];
    }
    case 'deposits': {
      const [list, students] = await Promise.all([getDepositEntries(hostelId), getAllStudents(hostelId)]);
      const name = new Map(students.map((s) => [s.id, s.name]));
      return [['tenant', 'date', 'type', 'amount', 'reason'], ...list.map((e) => [name.get(e.studentId), e.entryDate, e.kind, e.amount, e.reason])];
    }
    case 'rooms': {
      const list = await getAllRooms(hostelId);
      return [['name', 'beds', 'floor', 'type', 'branch', 'notes'], ...list.map((r) => [r.name, r.beds, r.floor, r.type, r.branch, r.notes])];
    }
    case 'guests': {
      const list = await getAllGuests(hostelId);
      return [
        ['name', 'phone', 'cnic', 'room', 'bed', 'daily_rate', 'days', 'total', 'check_in', 'check_out', 'active'],
        ...list.map((g) => [g.name, g.phone, g.cnic, g.roomName, g.bed, g.dailyRate, g.days, g.totalAmount, g.checkInDate, g.checkOutDate, g.active]),
      ];
    }
    case 'expenses': {
      const list = await getAllExpenses(hostelId);
      return [['date', 'category', 'amount', 'description', 'paid'], ...list.map((e) => [e.date, e.category, e.amount, e.description, e.paid])];
    }
    case 'staff': {
      const list = await getAllStaff(hostelId);
      return [['name', 'role', 'salary', 'phone', 'active'], ...list.map((s) => [s.name, s.role, s.salary, s.phone, s.active])];
    }
    case 'salaries': {
      const list = await getSalaryPayments(hostelId);
      return [['staff', 'month', 'year', 'amount', 'paid', 'paid_date'], ...list.map((p) => [p.staffName, p.month, p.year, p.amount, p.paid, p.paidDate])];
    }
    default:
      return [];
  }
}
