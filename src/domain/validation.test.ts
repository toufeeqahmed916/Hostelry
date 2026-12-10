import { describe, expect, it } from 'vitest';
import {
  formatCnicInput,
  formatPhone,
  normalizeCnic,
  normalizePhone,
  todayISO,
  validateAmount,
  validateCnic,
  validatePastDate,
  validatePhone,
} from './validation';

describe('phone', () => {
  it.each(['0300-1234567', '03001234567', '0300 1234567', '+92 300 1234567', '923001234567', '00923001234567'])(
    'accepts %s',
    (v) => {
      expect(validatePhone(v)).toBeNull();
      expect(normalizePhone(v)).toBe('923001234567');
    }
  );

  it.each(['0300-12345', '04235761234', '12345678901', 'abc'])('rejects %s', (v) => {
    expect(validatePhone(v)).not.toBeNull();
  });

  it('allows empty when optional, not when required', () => {
    expect(validatePhone('')).toBeNull();
    expect(validatePhone('', { required: true })).not.toBeNull();
  });

  it('displays both stored formats the same way', () => {
    expect(formatPhone('923001234567')).toBe('0300-1234567');
    expect(formatPhone('03001234567')).toBe('0300-1234567');
    expect(formatPhone('weird')).toBe('weird');
  });
});

describe('CNIC', () => {
  it('accepts 13 digits with or without dashes', () => {
    expect(validateCnic('35202-1234567-1')).toBeNull();
    expect(validateCnic('3520212345671')).toBeNull();
  });
  it('rejects wrong length', () => {
    expect(validateCnic('35202-123456-1')).not.toBeNull();
  });
  it('normalises to dashed form', () => {
    expect(normalizeCnic('3520212345671')).toBe('35202-1234567-1');
  });
  it('formats while typing', () => {
    expect(formatCnicInput('35202')).toBe('35202');
    expect(formatCnicInput('352021234')).toBe('35202-1234');
    expect(formatCnicInput('35202123456719')).toBe('35202-1234567-1');
  });
});

describe('amounts', () => {
  it('needs a positive whole number', () => {
    expect(validateAmount(12000)).toBeNull();
    expect(validateAmount(0)).not.toBeNull();
    expect(validateAmount(0, { allowZero: true })).toBeNull();
    expect(validateAmount(-5)).not.toBeNull();
    expect(validateAmount(99.5)).not.toBeNull();
    expect(validateAmount(NaN)).not.toBeNull();
  });
  it('respects a maximum', () => {
    expect(validateAmount(500, { max: 400 })).not.toBeNull();
  });
});

describe('dates', () => {
  const today = new Date(2026, 11, 10);
  it('builds a local YYYY-MM-DD', () => {
    expect(todayISO(today)).toBe('2026-12-10');
  });
  it('rejects future dates', () => {
    expect(validatePastDate('2026-12-11', { today })).not.toBeNull();
    expect(validatePastDate('2026-12-10', { today })).toBeNull();
    expect(validatePastDate('2025-01-01', { today })).toBeNull();
  });
  it('handles empty values', () => {
    expect(validatePastDate('', { today })).not.toBeNull();
    expect(validatePastDate('', { today, required: false })).toBeNull();
  });
});
