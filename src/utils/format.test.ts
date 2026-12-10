import { afterEach, describe, expect, it } from 'vitest';
import i18n from '../i18n';
import { formatDate, formatPKR, monthName, monthShort } from './format';

describe('formatting per language', () => {
  afterEach(() => i18n.changeLanguage('en'));

  it('English', () => {
    expect(formatPKR(12500)).toBe('Rs 12,500');
    expect(formatPKR(12499.6)).toBe('Rs 12,500');
    expect(monthName(3)).toBe('March');
    expect(monthShort(3)).toBe('Mar');
    expect(formatDate('2026-03-05')).toBe('05 Mar 2026');
  });

  it('Urdu', async () => {
    await i18n.changeLanguage('ur');
    expect(formatPKR(12500)).toBe('12,500 روپے');
    expect(monthName(3)).toBe('مارچ');
    expect(formatDate('2026-03-05')).toBe('05 مارچ 2026');
  });

  it('bad dates give empty text, not "Invalid Date"', () => {
    expect(formatDate('')).toBe('');
    expect(formatDate('nonsense')).toBe('');
  });
});
