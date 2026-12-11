import { buildDues, type DuesSummary } from './collection';
import { buildHisaab } from './hisaab';
import type { Period } from './period';
import { occupantsForRoom } from '../utils/beds';
import type { DepositEntry, Expense, Guest, Payment, Room, Student } from '../types';

// Phase 10 "growth" tools, as pure functions (tested in growth.test.ts):
//   morning summary  - what the owner should know today, to send on WhatsApp
//   vacancy          - free beds per room, for the shareable vacancy card
//   health           - one month's health card compared with the month before

// ---------- beds ----------
export interface RoomSpace { roomId: string; name: string; type: Room['type']; beds: number; free: number }

export const roomSpace = (rooms: Room[], students: Student[], guests: Guest[]): RoomSpace[] =>
  rooms.map((r) => {
    const used = occupantsForRoom(r.id, students, guests).length;
    return { roomId: r.id, name: r.name, type: r.type, beds: r.beds, free: Math.max(0, r.beds - used) };
  });

export interface Vacancy {
  freeBeds: number;
  totalBeds: number;
  rooms: RoomSpace[]; // only rooms with a free bed, most free first
  byType: { type: Room['type']; free: number }[];
  rentFrom: number | null; // lowest rent an active tenant pays now (a fair "from" price)
}

export const buildVacancy = (rooms: Room[], students: Student[], guests: Guest[]): Vacancy => {
  const space = roomSpace(rooms, students, guests);
  const open = space.filter((r) => r.free > 0).sort((a, b) => b.free - a.free || a.name.localeCompare(b.name));
  const types = new Map<Room['type'], number>();
  for (const r of open) types.set(r.type, (types.get(r.type) ?? 0) + r.free);
  const rents = students.filter((s) => s.active && s.rent > 0).map((s) => s.rent);
  return {
    freeBeds: open.reduce((s, r) => s + r.free, 0),
    totalBeds: space.reduce((s, r) => s + r.beds, 0),
    rooms: open,
    byType: [...types.entries()].map(([type, free]) => ({ type, free })),
    rentFrom: rents.length ? Math.min(...rents) : null,
  };
};

// ---------- morning summary ----------
export interface MorningSummary {
  dues: DuesSummary;
  collectedThisMonth: number;
  pendingThisMonth: number; // due today + late, right now
  freeBeds: number;
  totalBeds: number;
  guestsLeavingToday: Guest[];
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const buildMorningSummary = (
  data: { students: Student[]; payments: Payment[]; guests: Guest[]; rooms: Room[]; expenses: Expense[]; deposits: DepositEntry[] },
  today: Date = new Date()
): MorningSummary => {
  const period = { month: today.getMonth() + 1, year: today.getFullYear() };
  const h = buildHisaab(period, data);
  const v = buildVacancy(data.rooms, data.students, data.guests);
  const todayIso = iso(today);
  const dues = buildDues(data.students, data.payments, today);
  return {
    dues,
    collectedThisMonth: h.rentCollected,
    // Same as the "who owes" list on the home screen: due today + late.
    pendingThisMonth: dues.todayTotal + dues.overdueTotal,
    freeBeds: v.freeBeds,
    totalBeds: v.totalBeds,
    guestsLeavingToday: data.guests.filter((g) => g.active && g.checkOutDate.slice(0, 10) === todayIso),
  };
};

// ---------- monthly health card ----------
export type HealthGrade = 'good' | 'ok' | 'low';

export interface Health {
  period: Period;
  occupancyPct: number;
  bedsUsed: number;
  beds: number;
  collectionPct: number; // rent collected / rent due this month
  profit: number;
  lastProfit: number;
  profitChange: number; // profit - lastProfit
  topOverdue: { studentId: string; name: string; room?: string; owed: number }[];
  grade: HealthGrade;
}

export const previousPeriod = (p: Period): Period => (p.month === 1 ? { month: 12, year: p.year - 1 } : { month: p.month - 1, year: p.year });

export const gradeOf = (occupancyPct: number, collectionPct: number): HealthGrade => {
  const score = (occupancyPct + collectionPct) / 2;
  return score >= 80 ? 'good' : score >= 55 ? 'ok' : 'low';
};

export const buildHealth = (
  period: Period,
  data: { students: Student[]; payments: Payment[]; guests: Guest[]; rooms: Room[]; expenses: Expense[]; deposits: DepositEntry[] }
): Health => {
  const now = buildHisaab(period, data);
  const last = buildHisaab(previousPeriod(period), data);
  const space = roomSpace(data.rooms, data.students, data.guests);
  const beds = space.reduce((s, r) => s + r.beds, 0);
  const bedsUsed = space.reduce((s, r) => s + (r.beds - r.free), 0);
  const occupancyPct = beds ? Math.round((bedsUsed / beds) * 100) : 0;
  const collectionPct = now.rentDue ? Math.min(100, Math.round((now.rentCollected / now.rentDue) * 100)) : 100;
  return {
    period,
    occupancyPct,
    bedsUsed,
    beds,
    collectionPct,
    profit: now.profit,
    lastProfit: last.profit,
    profitChange: now.profit - last.profit,
    topOverdue: now.owed.slice(0, 3),
    grade: gradeOf(occupancyPct, collectionPct),
  };
};
