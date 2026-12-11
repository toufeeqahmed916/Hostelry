// Sample data for the dev preview (preview-ui.html). Pakistani names, a few
// rooms, rent that is paid, part paid and late, staff, guests and expenses.
import type { QueryClient } from '@tanstack/react-query';
import type { ActivityItem, DepositEntry, Expense, Guest, Hostel, Payment, Room, SalaryPayment, Staff, StaffAdvance, Student } from '../types';

export const H = 'preview-hostel';
const now = new Date();
const M = now.getMonth() + 1;
const Y = now.getFullYear();
const prev = M === 1 ? { m: 12, y: Y - 1 } : { m: M - 1, y: Y };
const iso = (d: Date) => d.toISOString().slice(0, 10);
const daysAgo = (n: number) => iso(new Date(now.getTime() - n * 86_400_000));
const daysAhead = (n: number) => iso(new Date(now.getTime() + n * 86_400_000));
// Join date on a given day of month, a few months back (that day is the due day).
const joined = (day: number, monthsBack = 3) => iso(new Date(Y, now.getMonth() - monthsBack, day));
const created = now.toISOString();

export const hostel: Hostel = { id: H, name: 'Al-Hamd Boys Hostel', ownerName: 'Ahmed Raza', phone: '923001234567', status: 'active', createdAt: created, organizationId: 'org1', city: 'Lahore', isPrimary: true };
export const hostel2: Hostel = { id: 'preview-hostel-2', name: 'Al-Hamd Girls Hostel', ownerName: 'Ahmed Raza', phone: '923001234567', status: 'active', createdAt: created, organizationId: 'org1', city: 'Lahore' };

const room = (id: string, name: string, beds: number, floor: number, type: Room['type']): Room => ({ id, hostelId: H, name, beds, floor, type, branch: 'Main Branch', createdAt: created });
export const rooms: Room[] = [room('r1', 'Room 101', 4, 1, 'Shared'), room('r2', 'Room 102', 2, 1, 'Double'), room('r3', 'Room 201', 3, 2, 'Shared'), room('r4', 'Room 202', 1, 2, 'Single')];
const roomName = (id: string) => rooms.find((r) => r.id === id)!.name;

const today = now.getDate();
const st = (id: string, name: string, roomId: string, bed: string, rent: number, day: number, phone: string, extra: Partial<Student> = {}): Student => ({
  id, hostelId: H, name, roomId, roomName: roomName(roomId), bed, rent, joinDate: joined(day), active: true, payMethod: 'Cash', phone, createdAt: created, ...extra,
});
export const students: Student[] = [
  st('s1', 'Ali Hassan', 'r1', 'Bed A', 12000, 1, '923001112233', { fatherName: 'Hassan Ali', institute: 'UET Lahore', cnic: '35202-1234567-1' }),
  st('s2', 'Usman Tariq', 'r1', 'Bed B', 12000, Math.max(1, today - 6), '923004445566'),
  st('s3', 'Bilal Ahmed', 'r1', 'Bed C', 11000, today, '923007778899'),
  st('s4', 'Hamza Sheikh', 'r2', 'Bed A', 15000, Math.min(28, today + 3), '923211234567'),
  st('s5', 'Zain Malik', 'r2', 'Bed B', 15000, 2, '923331234567'),
  st('s6', 'Fahad Iqbal', 'r3', 'Bed A', 10000, Math.max(1, today - 12), '923451234567'),
  st('s7', 'Saad Khan', 'r3', 'Bed B', 10000, 5, ''),
  st('s8', 'Imran Qureshi', 'r4', 'Bed A', 18000, 10, '923121234567', { active: false, leftMonth: prev.m, leftYear: prev.y }),
];

const pay = (id: string, studentId: string, m: number, y: number, amount: number, paidAmount: number, paidDaysAgo?: number): Payment => ({
  id, hostelId: H, studentId, studentName: students.find((s) => s.id === studentId)!.name, month: m, year: y, amount, paid: paidAmount >= amount, paidAmount,
  carriedAmount: 0, extraCharges: 0, rolledForward: false, paidDate: paidDaysAgo !== undefined ? daysAgo(paidDaysAgo) : null, createdAt: created,
});
export const payments: Payment[] = [
  pay('p1', 's1', M, Y, 12000, 12000, 3),
  { ...pay('p2', 's2', M, Y, 13500, 5000, 4), extraCharges: 1500, extraNote: 'Gas bill' },
  pay('p3', 's3', M, Y, 11000, 0),
  pay('p4', 's4', M, Y, 15000, 0),
  pay('p5', 's5', M, Y, 15000, 15000, 6),
  pay('p6', 's6', M, Y, 10000, 0),
  pay('p7', 's7', M, Y, 10000, 10000, 1),
  pay('q1', 's1', prev.m, prev.y, 12000, 12000, 34),
  pay('q2', 's2', prev.m, prev.y, 12000, 12000, 36),
  pay('q3', 's3', prev.m, prev.y, 11000, 11000, 31),
  pay('q5', 's5', prev.m, prev.y, 15000, 15000, 38),
  pay('q6', 's6', prev.m, prev.y, 10000, 10000, 40),
  pay('q8', 's8', prev.m, prev.y, 18000, 18000, 41),
];

export const guests: Guest[] = [
  { id: 'g1', hostelId: H, name: 'Kashif Mehmood', phone: '923019876543', cnic: '35202-7654321-3', fatherName: 'Mehmood Ahmed', roomId: 'r3', roomName: 'Room 201', bed: 'Bed C', dailyRate: 1500, days: 4, totalAmount: 6000, checkInDate: daysAgo(3), checkOutDate: daysAhead(1), active: true, createdAt: created },
  { id: 'g2', hostelId: H, name: 'Naveed Akhtar', roomId: 'r1', roomName: 'Room 101', bed: 'Bed D', dailyRate: 1200, days: 2, totalAmount: 2400, checkInDate: daysAgo(20), checkOutDate: daysAgo(18), active: false, createdAt: created },
];

export const staff: Staff[] = [
  { id: 't1', hostelId: H, name: 'Rashid Mehmood', role: 'Warden', salary: 30000, phone: '923331112222', active: true, createdAt: created },
  { id: 't2', hostelId: H, name: 'Shabbir Ahmed', role: 'Cook', salary: 25000, phone: '923451112222', active: true, createdAt: created },
  { id: 't3', hostelId: H, name: 'Nadeem Masih', role: 'Cleaner', salary: 18000, active: true, createdAt: created },
];
export const salaryPayments: SalaryPayment[] = [
  { id: 'sp1', hostelId: H, staffId: 't1', month: M, year: Y, amount: 30000, paid: true, paidDate: daysAgo(2), createdAt: created },
  { id: 'sp2', hostelId: H, staffId: 't1', month: prev.m, year: prev.y, amount: 30000, paid: true, paidDate: daysAgo(32), createdAt: created },
  { id: 'sp3', hostelId: H, staffId: 't2', month: prev.m, year: prev.y, amount: 25000, paid: true, paidDate: daysAgo(31), createdAt: created },
];
export const advances: StaffAdvance[] = [
  { id: 'a1', hostelId: H, staffId: 't2', amount: 5000, dateGiven: daysAgo(9), notes: 'Family emergency', settled: false, createdAt: created },
];

const ex = (id: string, category: string, amount: number, d: number, description?: string): Expense => ({ id, hostelId: H, category, amount, date: daysAgo(d), description, paid: true, createdAt: created });
export const expenses: Expense[] = [
  ex('e1', 'Electricity', 18500, 2, 'LESCO bill'),
  ex('e2', 'Gas', 4200, 4, 'SNGPL'),
  ex('e3', 'Internet', 3500, 6, 'PTCL'),
  ex('e4', 'Repair', 2800, 8, 'Water motor'),
  ex('e5', 'Staff Salary', 30000, 2, 'Rashid Mehmood'),
  ex('e6', 'Building Rent', 60000, 35),
];

export const deposits: DepositEntry[] = [
  { id: 'd1', hostelId: H, studentId: 's1', kind: 'received', amount: 10000, entryDate: daysAgo(90), createdAt: created },
  { id: 'd2', hostelId: H, studentId: 's4', kind: 'received', amount: 15000, entryDate: daysAgo(80), createdAt: created },
];

const act = (id: string, title: string, subtitle: string, d: number, icon: string, sign: ActivityItem['sign'], amount?: number): ActivityItem => ({
  id, type: 'x', title, subtitle, date: new Date(now.getTime() - d * 86_400_000).toISOString(), icon, sign, amount,
  iconColor: sign === '-' ? 'rgb(var(--c-accent-red))' : sign === '+' ? 'rgb(var(--c-accent-green))' : 'rgb(var(--c-accent-blue))',
  iconBg: sign === '-' ? 'rgb(var(--c-tint-red))' : sign === '+' ? 'rgb(var(--c-tint-green))' : 'rgb(var(--c-tint-blue))',
});
export const activity: ActivityItem[] = [
  act('x1', 'Rent received', 'Saad Khan · Room 201', 0, 'payments', '+', 10000),
  act('x2', 'Expense added', 'Electricity · LESCO bill', 2, 'receipt_long', '-', 18500),
  act('x3', 'Salary paid', 'Rashid Mehmood', 2, 'badge', '-', 30000),
  act('x4', 'Rent received', 'Ali Hassan · Room 101', 3, 'payments', '+', 12000),
  act('x5', 'Guest checked in', 'Kashif Mehmood · Room 201', 3, 'hotel', null),
  act('x6', 'Part payment', 'Usman Tariq · Room 101', 4, 'payments', '+', 5000),
  act('x7', 'Tenant added', 'Hamza Sheikh · Room 102', 9, 'person_add', null),
];

// Put every list in the cache so pages show it straight away.
export function seed(qc: QueryClient) {
  const set = (key: unknown[], data: unknown) => qc.setQueryData(key, data);
  set(['students', H], students);
  set(['payments-all', H], payments);
  set(['guests', H], guests);
  set(['rooms', H], rooms);
  set(['deposits', H], deposits);
  set(['expenses', H], expenses);
  set(['staff', H], staff);
  set(['salary-payments', H], salaryPayments);
  set(['activity', H], activity.slice(0, 6));
  set(['activity-full', H], activity);
  set(['owner-profile', H], { name: 'Ahmed Raza', hostelName: 'Al-Hamd Boys Hostel', phone: '923001234567' });
  set(['onboarding', H], true);
  set(['brand', H], { hostelName: 'Al-Hamd Boys Hostel', hostelPhone: '0300-1234567', hostelAddress: 'Johar Town, Lahore', logoUrl: null, brandColor: '#0f766e', showPoweredBy: true });
  set(['alert-settings'], { dues: true, plan: true, requests: true, quietStart: 22, quietEnd: 8, language: 'en' });
  set(['my-alerts'], [
    { id: 'n1', kind: 'dues', params: { hostel: 'Al-Hamd Boys Hostel', overdue: 2, today: 1, amount: 33000 }, link: '/', readAt: null, createdAt: new Date().toISOString() },
    { id: 'n2', kind: 'plan_expiry', params: { name: 'Al-Hamd', days: 7 }, link: '/renew', readAt: created, createdAt: created },
  ]);
  set(['my-plan'], { organizationId: 'org1', plan: 'lifetime', planName: 'Lifetime', price: 25000, maxBeds: null, maxHostels: 5, expiresAt: null, state: 'none', daysLeft: null, bedsUsed: 10, renewalPending: false });
  set(['staff-advances', H, 't2'], advances);
  ['t1', 't3'].forEach((id) => set(['staff-advances', H, id], []));
  const trend = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Y, now.getMonth() - 5 + i, 1);
    return { month: d.getMonth() + 1, year: d.getFullYear(), label: d.toLocaleString('en', { month: 'short' }), collected: 70000 + i * 6000, expenses: 90000 - i * 5000 };
  });
  set(['revenue-trend', H], trend);
  set(['expense-breakdown', H], [
    { category: 'Building Rent', amount: 60000 }, { category: 'Staff Salary', amount: 30000 }, { category: 'Electricity', amount: 18500 },
    { category: 'Gas', amount: 4200 }, { category: 'Internet', amount: 3500 }, { category: 'Repair', amount: 2800 },
  ]);
  set(['admin-orgs'], [
    { id: 'org1', name: 'Al-Hamd', displayName: 'Al-Hamd Hostels', slug: 'al-hamd', plan: 'lifetime', planExpiresAt: null, status: 'active', createdAt: created, logoUrl: null, primaryColor: '#0f766e', contactPhone: null, contactWhatsapp: '923001234567', address: 'Johar Town, Lahore', showPoweredBy: true, ownerEmail: 'owner@example.com', ownerPhone: '923001234567', hostels: 2, beds: 10, tenants: 7 },
    { id: 'org2', name: 'Star Girls Hostel', displayName: null, slug: 'star', plan: 'lifetime', planExpiresAt: daysAhead(4), status: 'active', createdAt: created, logoUrl: null, primaryColor: '#7c3aed', contactPhone: null, contactWhatsapp: null, address: null, showPoweredBy: true, ownerEmail: 'star@example.com', ownerPhone: '923331234567', hostels: 1, beds: 24, tenants: 19 },
    { id: 'org3', name: 'City PG', displayName: null, slug: 'city-pg', plan: null, planExpiresAt: null, status: 'suspended', createdAt: created, logoUrl: null, primaryColor: null, contactPhone: null, contactWhatsapp: null, address: null, showPoweredBy: true, ownerEmail: 'city@example.com', ownerPhone: null, hostels: 1, beds: 0, tenants: 0 },
  ]);
  set(['admin-requests', 'pending'], [
    { id: 'rq1', kind: 'new', status: 'pending', ownerName: 'Tariq Jameel', hostelNames: ['Madina Boys Hostel'], city: 'Faisalabad', whatsapp: '923009998877', email: 'tariq@example.com', beds: 30, plan: 'lifetime', months: 1, amount: 25000, paymentMethod: 'jazzcash', transactionId: '01234567890', wantedSlug: null, brandColor: null, address: null, tenantContact: null, logoPath: null, proofPath: 'x/proof.jpg', createdAt: created, rejectReason: null, renewalFor: null },
    { id: 'rq2', kind: 'renewal', status: 'pending', ownerName: 'Star Owner', hostelNames: ['Star Girls Hostel'], city: 'Lahore', whatsapp: '923331234567', email: 'star@example.com', beds: null, plan: 'lifetime', months: 1, amount: 25000, paymentMethod: 'easypaisa', transactionId: '99887766', wantedSlug: null, brandColor: null, address: null, tenantContact: null, logoPath: null, proofPath: 'x/proof2.jpg', createdAt: created, rejectReason: null, renewalFor: 'org2' },
  ]);
  set(['plans'], [{ id: 'lifetime', name: 'Lifetime', price: 25000, maxBeds: null, maxHostels: 5, sortOrder: 0, active: true, lifetime: true }]);
  set(['platform-settings'], { jazzcashNumber: '923001234567', jazzcashName: 'Hostelry', easypaisaNumber: null, easypaisaName: null, bankName: 'Meezan Bank', iban: 'PK00MEZN0000000000000000', accountTitle: 'Hostelry', raastId: null, salesWhatsapp: '923001234567', appUrl: null });
}
