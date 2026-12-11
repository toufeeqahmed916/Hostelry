// ============================================================
// Rent collection rules (partial payments and carry-forward), ported from
// hostelry-app/src/database/students.ts. Amounts are whole rupees.
// ============================================================

export interface OpenPaymentRow {
  amount: number;
  paidAmount?: number | null;
}

// Unpaid balance still open from earlier months. When the next month's row is
// created this is added to that month's rent, and the old rows are marked
// rolled_forward so the same money is never counted twice.
export const carryForwardAmount = (openRows: OpenPaymentRow[]): number =>
  openRows.reduce((sum, row) => sum + (row.amount - (row.paidAmount ?? 0)), 0);

// The amount due on a newly created month = that month's rent + carried balance.
export const newMonthAmount = (rent: number, openRows: OpenPaymentRow[]) => {
  const carry = carryForwardAmount(openRows);
  return { amount: rent + carry, carriedAmount: carry };
};

// A month only counts as "paid" once the full amount is collected. Anything
// less stays open and rolls into next month.
export const applyCollection = (amountDue: number, totalCollected: number) => ({
  paid: totalCollected >= amountDue,
  paidAmount: totalCollected,
  remaining: Math.max(0, amountDue - totalCollected),
});

// Extra charges for one month (gas, internet, a fine...). The amount due
// moves by the change, and the month is paid only if what was collected
// still covers the new amount.
export const applyExtraCharge = (p: { amount: number; paidAmount: number; extraCharges: number }, extra: number) => {
  const amount = Math.max(0, p.amount - p.extraCharges + Math.max(0, Math.round(extra)));
  return { amount, paid: p.paidAmount >= amount };
};

// What is still owed on a single payment row.
export const outstandingOf = (p: { amount: number; paidAmount: number; paid: boolean }): number =>
  p.paid ? 0 : Math.max(0, p.amount - p.paidAmount);
