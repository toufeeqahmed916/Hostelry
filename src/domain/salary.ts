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
