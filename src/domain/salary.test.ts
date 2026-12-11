import { describe, expect, it } from 'vitest';
import { computeSalaryPayout, pendingAdvanceTotal, staffMoneyByMonth } from './salary';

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

describe('money given to a staff member', () => {
  // Cleaner, salary 20,000. December: salary paid on 1 Dec, advance 5,000 on 10 Dec.
  // January: salary paid on 1 Jan with the 5,000 taken off, so 15,000 leaves the till.
  const salaries = [
    { amount: 20000, paid: true, paidDate: '2026-12-01' },
    { amount: 20000, paid: true, paidDate: '2027-01-01' },
    { amount: 20000, paid: false, paidDate: null },
  ];
  const advances = [{ amount: 5000, dateGiven: '2026-12-10', settled: true, settledDate: '2027-01-01' }];
  const rows = staffMoneyByMonth(salaries, advances);

  it('counts the advance in the month it was given (20,000 + 5,000)', () => {
    const dec = rows.find((r) => r.key === '2026-12')!;
    expect([dec.salary, dec.advances, dec.total]).toEqual([20000, 5000, 25000]);
  });

  it('counts only the cash paid next month (15,000)', () => {
    const jan = rows.find((r) => r.key === '2027-01')!;
    expect([jan.salary, jan.advances, jan.total]).toEqual([15000, 0, 15000]);
  });

  it('lists the newest month first and skips unpaid salaries', () => {
    expect(rows.map((r) => r.key)).toEqual(['2027-01', '2026-12']);
  });
});
