import { computeFinanceTotals, type Period } from './period';
import type { DepositEntry, Expense, Guest, Payment, Student } from '../types';

// Monthly hisaab: one month's full account in numbers. Pure, so it is easy to
// test; the PDF (pages/reports/hisaab) only draws what this returns.

// Expenses saved by the staff screens (see lib/staff.ts). Shown as "Salaries".
export const SALARY_CATEGORIES = ['Staff Salary', 'Staff Advance'];

export interface HisaabOwed {
  studentId: string;
  name: string;
  room?: string;
  owed: number;
}

export interface Hisaab {
  period: Period;
  rentDue: number; // everything tenants had to pay this month (rent + carried + extras)
  rentCollected: number;
  rentPending: number;
  extraCharges: number; // part of rentDue the owner added as extra charges
  guestIncome: number;
  totalIn: number; // rent collected + guests
  expenses: { category: string; amount: number }[]; // without salaries, biggest first
  salaries: number;
  totalOut: number; // all expenses including salaries
  profit: number; // totalIn - totalOut
  depositsHeld: number; // security deposits held at the end of the month
  owed: HisaabOwed[]; // tenants who still owe for this month, biggest first
}

const inMonth = (iso: string, p: Period) => {
  const [y, m] = iso.slice(0, 7).split('-').map(Number);
  return y === p.year && m === p.month;
};

const monthEnd = (p: Period) => {
  const last = new Date(p.year, p.month, 0).getDate();
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(last).padStart(2, '0')}`;
};

export const buildHisaab = (
  period: Period,
  data: { students: Student[]; payments: Payment[]; guests: Guest[]; expenses: Expense[]; deposits: DepositEntry[] }
): Hisaab => {
  const totals = computeFinanceTotals(data.students, data.payments, data.guests, period);

  const owed: HisaabOwed[] = [];
  let extraCharges = 0;
  for (const st of totals.studentsInPeriod) {
    const pay = totals.paymentOf(st.id);
    if (!pay) continue;
    extraCharges += pay.extraCharges ?? 0;
    const left = pay.paid ? 0 : Math.max(0, pay.amount - pay.paidAmount);
    if (left > 0) owed.push({ studentId: st.id, name: st.name, room: st.roomName, owed: left });
  }
  owed.sort((a, b) => b.owed - a.owed);

  const byCat = new Map<string, number>();
  let salaries = 0;
  let totalOut = 0;
  for (const e of data.expenses) {
    if (!inMonth(e.date, period)) continue;
    totalOut += e.amount;
    if (SALARY_CATEGORIES.includes(e.category)) salaries += e.amount;
    else byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.amount);
  }
  const expenses = [...byCat.entries()].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount);

  const end = monthEnd(period);
  const depositsHeld = data.deposits
    .filter((d) => d.entryDate <= end)
    .reduce((s, d) => s + (d.kind === 'received' ? d.amount : -d.amount), 0);

  const totalIn = totals.rentCollected + totals.guestTotal;
  return {
    period,
    rentDue: totals.rentTotal,
    rentCollected: totals.rentCollected,
    rentPending: owed.reduce((s, o) => s + o.owed, 0),
    extraCharges,
    guestIncome: totals.guestTotal,
    totalIn,
    expenses,
    salaries,
    totalOut,
    profit: totalIn - totalOut,
    depositsHeld: Math.max(0, depositsHeld),
    owed,
  };
};
