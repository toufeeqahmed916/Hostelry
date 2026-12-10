import { describe, expect, it } from 'vitest';
import { accountsText, buildReminder, dueText, fillTemplate } from './reminders';

const due = new Date(2026, 2, 5);

describe('reminders', () => {
  it('fills placeholders and leaves unknown ones as typed', () => {
    expect(fillTemplate('Hi {name}, {unknown}', { name: 'Ali' })).toBe('Hi Ali, {unknown}');
  });

  it('describes how late the rent is in each language', () => {
    expect(dueText(3, due, 'en')).toBe('is 3 days late.');
    expect(dueText(1, due, 'en')).toBe('is 1 day late.');
    expect(dueText(0, due, 'roman')).toBe('aaj due hai.');
    expect(dueText(-2, due, 'en')).toBe('is due on 5 March.');
    expect(dueText(4, due, 'ur')).toBe('4 دن سے باقی ہے۔');
  });

  it('lists only the accounts the owner filled in, always with cash', () => {
    const text = accountsText({ jazzcashNumber: '923001234567', jazzcashName: 'Ahmed', raastId: '03001234567' }, 'en');
    expect(text).toBe('• JazzCash: 0300-1234567 (Ahmed)\n• Raast ID: 03001234567\n• Cash at the hostel office');
    expect(accountsText(null, 'roman')).toBe('• Hostel office mein cash');
  });

  it('builds the default English reminder', () => {
    const msg = buildReminder({ lang: 'en', name: 'Ali', hostel: 'Al-Hamd', amount: 12500, month: 3, year: 2026, days: 2, dueDate: due });
    expect(msg).toContain('Assalam o Alaikum Ali,');
    expect(msg).toContain('Reminder from Al-Hamd: your rent of Rs 12,500 for March 2026 is 2 days late.');
    expect(msg).toContain('• Cash at the hostel office');
  });

  it('uses Urdu amounts and months in Urdu', () => {
    const msg = buildReminder({ lang: 'ur', name: 'علی', hostel: 'الحمد', amount: 12500, month: 3, year: 2026, days: 0, dueDate: due });
    expect(msg).toContain('مارچ 2026 کا کرایہ 12,500 روپے آج واجب الادا ہے۔');
  });

  it("uses the owner's own template when saved, default when blank", () => {
    const base = { lang: 'roman' as const, name: 'Ali', hostel: 'H', amount: 9000, month: 1, year: 2026, days: 1, dueDate: due };
    expect(buildReminder({ ...base, templates: { roman: '{name} bhai, {amount} {due}' } })).toBe('Ali bhai, Rs 9,000 1 din se baqi hai.');
    expect(buildReminder({ ...base, templates: { roman: '   ' } })).toContain('yaad dehani');
  });
});
