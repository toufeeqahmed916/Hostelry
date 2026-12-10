import { describe, expect, it } from 'vitest';
import { isMissingInDatabase } from './errors';
import { describeActivity } from '../domain/activity';

describe('isMissingInDatabase (migration not run yet)', () => {
  it('recognises missing functions and tables', () => {
    expect(isMissingInDatabase({ code: 'PGRST202', message: 'Could not find the function public.generate_my_rent_rows' })).toBe(true);
    expect(isMissingInDatabase({ code: 'PGRST205', message: "Could not find the table 'public.activity_log'" })).toBe(true);
    expect(isMissingInDatabase({ code: '42P01', message: 'relation "activity_log" does not exist' })).toBe(true);
    expect(isMissingInDatabase({ code: '42703', message: 'column organizations.default_language does not exist' })).toBe(true);
  });
  it('does not hide real errors', () => {
    expect(isMissingInDatabase({ code: '42501', message: 'Not allowed' })).toBe(false);
    expect(isMissingInDatabase({ message: 'Failed to fetch' })).toBe(false);
    expect(isMissingInDatabase(null)).toBe(false);
  });
});

describe('describeActivity', () => {
  it('marks money in and out', () => {
    expect(describeActivity('rent_paid').sign).toBe('+');
    expect(describeActivity('expense_added').sign).toBe('-');
    expect(describeActivity('advance_given').sign).toBe('-');
    expect(describeActivity('rent_changed').sign).toBeNull();
  });
  it('has a safe default for unknown actions', () => {
    expect(describeActivity('something_new').icon).toBe('history');
  });
});
