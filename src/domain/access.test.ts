import { describe, expect, it } from 'vitest';
import { amountFor, bannerFor, isReadOnly, passwordProblem, SLUG_RE, splitHostelNames, suggestSlug, type MyPlan } from './access';

const base: MyPlan = {
  organizationId: 'x', plan: 'starter', planName: 'Starter', price: 1500, maxBeds: 30, maxHostels: 1,
  expiresAt: null, state: 'active', daysLeft: 20, bedsUsed: 10, renewalPending: false,
};

describe('access rules', () => {
  it('amount = price per month x months, whole rupees', () => {
    expect(amountFor({ price: 1500 }, 6)).toBe(9000);
    expect(amountFor({ price: 1500 }, 0)).toBe(1500);
    expect(amountFor(null, 3)).toBe(0);
  });

  it('banner only near or after the end of the plan', () => {
    expect(bannerFor(base)).toBeNull();
    expect(bannerFor({ ...base, state: 'none' })).toBeNull();
    expect(bannerFor({ ...base, state: 'expiring' })?.tone).toBe('info');
    expect(bannerFor({ ...base, state: 'grace' })?.tone).toBe('warning');
    expect(bannerFor({ ...base, state: 'read_only' })?.tone).toBe('danger');
    expect(isReadOnly({ ...base, state: 'read_only' })).toBe(true);
    expect(isReadOnly({ ...base, state: 'grace' })).toBe(false);
  });

  it('suggests a valid app link from the hostel name', () => {
    expect(suggestSlug('Al-Hamd Boys Hostel')).toBe('al-hamd');
    expect(suggestSlug('Madina Girls Hostel, Lahore')).toBe('madina-lahore');
    expect(SLUG_RE.test(suggestSlug('Al-Hamd Boys Hostel'))).toBe(true);
    expect(SLUG_RE.test('a')).toBe(false);
    expect(SLUG_RE.test('-bad')).toBe(false);
  });

  it('splits hostel names typed one per line or with commas', () => {
    expect(splitHostelNames('Al-Hamd Boys\n  Al-Hamd   Girls ,X, Noor')).toEqual(['Al-Hamd Boys', 'Al-Hamd Girls', 'Noor']);
  });

  it('new password needs 8+ characters with letters and numbers', () => {
    expect(passwordProblem('abc')).toBe('short');
    expect(passwordProblem('abcdefgh')).toBe('weak');
    expect(passwordProblem('hostel2026')).toBeNull();
  });
});
