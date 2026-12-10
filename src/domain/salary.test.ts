import { describe, expect, it } from 'vitest';
import { computeSalaryPayout, pendingAdvanceTotal } from './salary';

describe('peshgi deduction', () => {
  it('pays the full salary when there is no advance', () => {
    expect(computeSalaryPayout(25000, [], 'Aslam')).toEqual({
      advanceTotal: 0,
      netAmount: 25000,
      description: 'Salary for Aslam',
    });
  });

  it('deducts all pending advances', () => {
    const r = computeSalaryPayout(25000, [{ amount: 5000 }, { amount: 3000 }], 'Aslam');
    expect(r.advanceTotal).toBe(8000);
    expect(r.netAmount).toBe(17000);
    expect(r.description).toBe('Salary for Aslam (Rs 8000 advance taken off)');
  });

  it('never pays a negative amount when advances exceed salary', () => {
    expect(computeSalaryPayout(20000, [{ amount: 25000 }], 'Aslam').netAmount).toBe(0);
  });

  it('totals pending advances', () => {
    expect(pendingAdvanceTotal([{ amount: 1000 }, { amount: 2500 }])).toBe(3500);
  });
});
