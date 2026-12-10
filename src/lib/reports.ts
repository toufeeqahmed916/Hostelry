import { getAllPayments } from './payments';
import { getAllExpenses } from './expenses';
import { getAllGuests } from './guests';
import { monthShort } from '../utils/format';

// ---------- Reports (aggregations, computed from existing tables) ----------
export const getRevenueTrend = async (
  hostelId: string,
  months = 6
): Promise<{ month: number; year: number; label: string; collected: number; expenses: number }[]> => {
  const [payments, expenses, guests] = await Promise.all([getAllPayments(hostelId), getAllExpenses(hostelId), getAllGuests(hostelId)]);
  const today = new Date();
  const buckets: { month: number; year: number; label: string; collected: number; expenses: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const month = d.getMonth() + 1;
    const year = d.getFullYear();
    // Partial payments count toward what's actually collected, same as the mobile app.
    const rentCollected = payments
      .filter((p) => p.month === month && p.year === year)
      .reduce((s, p) => s + (p.paidAmount ?? (p.paid ? p.amount : 0)), 0);
    // Guests pay in full at check-in, so their revenue counts the month they checked in.
    const guestRevenue = guests
      .filter((g) => {
        const gd = new Date(g.checkInDate);
        return gd.getMonth() + 1 === month && gd.getFullYear() === year;
      })
      .reduce((s, g) => s + g.totalAmount, 0);
    const monthExpenses = expenses
      .filter((e) => {
        const ed = new Date(e.date);
        return ed.getMonth() + 1 === month && ed.getFullYear() === year;
      })
      .reduce((s, e) => s + e.amount, 0);
    buckets.push({ month, year, label: monthShort(month), collected: rentCollected + guestRevenue, expenses: monthExpenses });
  }
  return buckets;
};

export const getExpenseBreakdown = async (hostelId: string): Promise<{ category: string; amount: number }[]> => {
  const expenses = await getAllExpenses(hostelId);
  const map = new Map<string, number>();
  expenses.forEach((e) => map.set(e.category, (map.get(e.category) ?? 0) + e.amount));
  return Array.from(map.entries())
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);
};
