import { normalizeCnic } from './validation';
import type { Guest, Student } from '../types';

// Hotel Eye / police register: everyone who stays (tenants and short-stay
// guests) with the details the police ask for. Pure, so it is easy to test.

export type RegisterFilter = 'now' | 'month' | 'all';
export type MissingField = 'cnic' | 'fatherName' | 'address' | 'phone';

export interface RegisterRow {
  kind: 'tenant' | 'guest';
  id: string;
  name: string;
  fatherName: string;
  cnic: string;
  phone: string;
  address: string;
  room: string;
  bed: string;
  checkIn: string; // YYYY-MM-DD
  checkOut: string; // YYYY-MM-DD for guests; '' for tenants still living here
  leftMonth?: { month: number; year: number } | null; // tenants who left (exact day is not saved)
  staying: boolean;
  cnicPhotos: boolean;
  missing: MissingField[];
}

const missingOf = (r: Pick<RegisterRow, 'cnic' | 'fatherName' | 'address' | 'phone'>): MissingField[] => {
  const out: MissingField[] = [];
  if (!r.cnic) out.push('cnic');
  if (!r.fatherName) out.push('fatherName');
  if (!r.address) out.push('address');
  if (!r.phone) out.push('phone');
  return out;
};

const fromStudent = (s: Student): RegisterRow => {
  const base = {
    kind: 'tenant' as const,
    id: s.id,
    name: s.name,
    fatherName: s.fatherName?.trim() ?? '',
    cnic: s.cnic ? normalizeCnic(s.cnic) : '',
    phone: s.phone ?? '',
    address: s.homeAddress?.trim() ?? '',
    room: s.roomName ?? '',
    bed: s.bed ?? '',
    checkIn: s.joinDate.slice(0, 10),
    checkOut: '',
    leftMonth: !s.active && s.leftMonth && s.leftYear ? { month: s.leftMonth, year: s.leftYear } : null,
    staying: s.active,
    cnicPhotos: !!(s.cnicFrontPath && s.cnicBackPath),
  };
  return { ...base, missing: missingOf(base) };
};

const fromGuest = (g: Guest): RegisterRow => {
  const base = {
    kind: 'guest' as const,
    id: g.id,
    name: g.name,
    fatherName: g.fatherName?.trim() ?? '',
    cnic: g.cnic ? normalizeCnic(g.cnic) : '',
    phone: g.phone ?? '',
    address: g.homeAddress?.trim() ?? '',
    room: g.roomName ?? '',
    bed: g.bed ?? '',
    checkIn: g.checkInDate.slice(0, 10),
    checkOut: g.checkOutDate.slice(0, 10),
    leftMonth: null,
    staying: g.active,
    cnicPhotos: false,
  };
  return { ...base, missing: missingOf(base) };
};

// `today` is YYYY-MM-DD. "month" = checked in during today's month.
export const buildRegister = (students: Student[], guests: Guest[], filter: RegisterFilter, today: string): RegisterRow[] => {
  const all = [...students.map(fromStudent), ...guests.map(fromGuest)];
  const ym = today.slice(0, 7);
  const rows = all.filter((r) => (filter === 'now' ? r.staying : filter === 'month' ? r.checkIn.slice(0, 7) === ym : true));
  // Newest check-in first; same day: by name.
  return rows.sort((a, b) => b.checkIn.localeCompare(a.checkIn) || a.name.localeCompare(b.name));
};

// Table for Excel / copy-paste. `labels` are the column headings in the app's language.
export const registerTable = (rows: RegisterRow[], labels: { headers: string[]; tenant: string; guest: string; staying: string }): string[][] => [
  labels.headers,
  ...rows.map((r) => [
    r.kind === 'tenant' ? labels.tenant : labels.guest,
    r.name,
    r.fatherName,
    r.cnic,
    r.phone,
    r.address,
    r.room,
    r.bed,
    r.checkIn,
    r.checkOut || (r.staying ? labels.staying : r.leftMonth ? `${r.leftMonth.year}-${String(r.leftMonth.month).padStart(2, '0')}` : ''),
  ]),
];

// Tab-separated text: pastes straight into Excel / Google Sheets cells.
export const toTsv = (table: string[][]): string => table.map((r) => r.map((c) => c.replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n');
