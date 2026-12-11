// ============================================================
// Staff salary and advance ("peshgi") rules, ported from
// hostelry-app/src/database/staff.ts.
//
// When a salary is marked paid, every pending advance is deducted first.
// The expense recorded is what actually left the till (never below zero),
// and all pending advances are then marked settled.
// ============================================================

export interface PendingAdvance {
  amount: number;
}

export const computeSalaryPayout = (salary: number, pendingAdvances: PendingAdvance[], staffName: string) => {
  const advanceTotal = pendingAdvances.reduce((sum, a) => sum + a.amount, 0);
  const netAmount = Math.max(0, salary - advanceTotal);
  const description =
    advanceTotal > 0 ? `Salary for ${staffName} (Rs ${advanceTotal} advance taken off)` : `Salary for ${staffName}`;
  return { advanceTotal, netAmount, description };
};

export const pendingAdvanceTotal = (pendingAdvances: PendingAdvance[]): number =>
  pendingAdvances.reduce((sum, a) => sum + a.amount, 0);

// ---------- money given to one staff member, month by month ----------
// Counted on the day the cash left: an advance in the month it was given,
// a salary in the month it was paid, minus the advances taken off it that day
// (that money was already counted when the advance was given).
export interface StaffMoneyMonth { key: string; year: number; month: number; salary: number; advances: number; total: number }

type PaidSalary = { amount: number; paid: boolean; paidDate?: string | null };
type GivenAdvance = { amount: number; dateGiven: string; settled: boolean; settledDate?: string | null };

export const staffMoneyByMonth = (salaries: PaidSalary[], advances: GivenAdvance[]): StaffMoneyMonth[] => {
  const months = new Map<string, StaffMoneyMonth>();
  const at = (iso: string) => {
    const key = iso.slice(0, 7);
    if (!months.has(key)) {
      const [year, month] = key.split('-').map(Number);
      months.set(key, { key, year, month, salary: 0, advances: 0, total: 0 });
    }
    return months.get(key)!;
  };
  for (const a of advances) {
    if (a.dateGiven) at(a.dateGiven).advances += a.amount;
  }
  for (const p of salaries) {
    if (!p.paid || !p.paidDate) continue;
    const takenOff = advances.filter((a) => a.settled && a.settledDate === p.paidDate).reduce((s, a) => s + a.amount, 0);
    at(p.paidDate).salary += Math.max(0, p.amount - takenOff);
  }
  for (const m of months.values()) m.total = m.salary + m.advances;
  return [...months.values()].sort((a, b) => b.key.localeCompare(a.key));
};
