import { describe, expect, it } from 'vitest';
import { applyCollection, applyExtraCharge, carryForwardAmount, newMonthAmount, outstandingOf } from './payments';

describe('carry-forward', () => {
  it('is zero when nothing is open', () => {
    expect(carryForwardAmount([])).toBe(0);
    expect(newMonthAmount(12000, [])).toEqual({ amount: 12000, carriedAmount: 0 });
  });

  it('carries an unpaid month in full', () => {
    expect(newMonthAmount(12000, [{ amount: 12000, paidAmount: 0 }])).toEqual({ amount: 24000, carriedAmount: 12000 });
  });

  it('carries only the shortfall of a partial payment', () => {
    // Paid Rs 8,000 of Rs 12,000 -> Rs 4,000 moves to next month
    expect(newMonthAmount(12000, [{ amount: 12000, paidAmount: 8000 }])).toEqual({ amount: 16000, carriedAmount: 4000 });
  });

  it('adds up several open months and treats a missing paidAmount as 0', () => {
    expect(carryForwardAmount([{ amount: 10000, paidAmount: 2500 }, { amount: 10000, paidAmount: null }, { amount: 10000 }])).toBe(27500);
  });
});

describe('applyCollection (partial payments)', () => {
  it('stays unpaid on a partial collection', () => {
    expect(applyCollection(16000, 10000)).toEqual({ paid: false, paidAmount: 10000, remaining: 6000 });
  });
  it('becomes paid once the full amount is collected', () => {
    expect(applyCollection(16000, 16000)).toEqual({ paid: true, paidAmount: 16000, remaining: 0 });
  });
  it('treats over-collection as paid with nothing remaining', () => {
    expect(applyCollection(16000, 17000).remaining).toBe(0);
    expect(applyCollection(16000, 17000).paid).toBe(true);
  });
});

describe('outstandingOf', () => {
  it('is zero for paid rows', () => {
    expect(outstandingOf({ amount: 12000, paidAmount: 12000, paid: true })).toBe(0);
  });
  it('is the remaining balance for open rows', () => {
    expect(outstandingOf({ amount: 12000, paidAmount: 5000, paid: false })).toBe(7000);
  });
});

describe('applyExtraCharge', () => {
  it('adds extra charges to the amount due', () => {
    expect(applyExtraCharge({ amount: 12000, paidAmount: 0, extraCharges: 0 }, 1500)).toEqual({ amount: 13500, paid: false });
  });
  it('replaces the old extra amount instead of adding twice', () => {
    expect(applyExtraCharge({ amount: 13500, paidAmount: 0, extraCharges: 1500 }, 500)).toEqual({ amount: 12500, paid: false });
  });
  it('re-opens a paid month when an extra charge is added', () => {
    expect(applyExtraCharge({ amount: 12000, paidAmount: 12000, extraCharges: 0 }, 800)).toEqual({ amount: 12800, paid: false });
  });
  it('marks the month paid again when the extra is removed', () => {
    expect(applyExtraCharge({ amount: 12800, paidAmount: 12000, extraCharges: 800 }, 0)).toEqual({ amount: 12000, paid: true });
  });
});
