// ============================================================
// WhatsApp rent reminders in English, Urdu or Roman Urdu.
// The owner can replace each language's text in Settings; these are the
// built-in versions. They are message content (what the tenant reads),
// so they live here and not in the app's UI translation files: a reminder
// must come out in the tenant's language whatever language the owner uses.
//
// Placeholders: {name} {amount} {month} {due} {hostel} {accounts}
// ============================================================

export type ReminderLang = 'en' | 'ur' | 'roman';
export const REMINDER_LANGS: ReminderLang[] = ['en', 'ur', 'roman'];
export const isReminderLang = (v: unknown): v is ReminderLang => v === 'en' || v === 'ur' || v === 'roman';

export type ReminderTemplates = Partial<Record<ReminderLang, string>>;

export const PLACEHOLDERS = ['name', 'amount', 'month', 'due', 'hostel', 'accounts'] as const;

export const DEFAULT_TEMPLATES: Record<ReminderLang, string> = {
  en:
    'Assalam o Alaikum {name},\n' +
    'Reminder from {hostel}: your rent of {amount} for {month} {due}\n\n' +
    'You can pay by:\n{accounts}\n\n' +
    'Please send a screenshot after paying. JazakAllah!',
  ur:
    'السلام علیکم {name}،\n' +
    '{hostel} کی طرف سے یاد دہانی: {month} کا کرایہ {amount} {due}\n\n' +
    'ادائیگی کے طریقے:\n{accounts}\n\n' +
    'ادائیگی کے بعد اسکرین شاٹ ضرور بھیجیں۔ جزاک اللہ!',
  roman:
    'Assalam o Alaikum {name},\n' +
    '{hostel} ki taraf se yaad dehani: {month} ka kiraya {amount} {due}\n\n' +
    'Payment ke tareeqay:\n{accounts}\n\n' +
    'Payment ke baad screenshot zaroor bhejein. JazakAllah!',
};

const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_UR = ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'];

const group = (n: number) => Math.round(n).toLocaleString('en-PK');

export const reminderAmount = (amount: number, lang: ReminderLang) => (lang === 'ur' ? `${group(amount)} روپے` : `Rs ${group(amount)}`);

export const reminderMonth = (month: number, year: number, lang: ReminderLang) =>
  `${(lang === 'ur' ? MONTHS_UR : MONTHS_EN)[month - 1]} ${year}`;

const shortDate = (d: Date, lang: ReminderLang) =>
  `${d.getDate()} ${(lang === 'ur' ? MONTHS_UR : MONTHS_EN)[d.getMonth()]}`;

// days > 0: late by that many days; 0: due today; < 0: due on `dueDate`.
export function dueText(days: number, dueDate: Date, lang: ReminderLang): string {
  if (lang === 'ur') {
    if (days > 0) return `${days} دن سے باقی ہے۔`;
    if (days === 0) return 'آج واجب الادا ہے۔';
    return `${shortDate(dueDate, lang)} کو واجب الادا ہے۔`;
  }
  if (lang === 'roman') {
    if (days > 0) return `${days} din se baqi hai.`;
    if (days === 0) return 'aaj due hai.';
    return `${shortDate(dueDate, lang)} ko due hai.`;
  }
  if (days > 0) return `is ${days} ${days === 1 ? 'day' : 'days'} late.`;
  if (days === 0) return 'is due today.';
  return `is due on ${shortDate(dueDate, lang)}.`;
}

// ---------- the owner's payment accounts ----------
export interface PaymentAccounts {
  jazzcashNumber?: string | null;
  jazzcashName?: string | null;
  easypaisaNumber?: string | null;
  easypaisaName?: string | null;
  bankName?: string | null;
  iban?: string | null;
  accountTitle?: string | null;
  raastId?: string | null;
}

// 923001234567 -> 0300-1234567 (how people read numbers in Pakistan).
const localPhone = (v: string) => {
  const d = v.replace(/\D/g, '');
  const local = d.startsWith('92') ? '0' + d.slice(2) : d;
  return /^03\d{9}$/.test(local) ? `${local.slice(0, 4)}-${local.slice(4)}` : v;
};
const withName = (value: string, name?: string | null) => (name?.trim() ? `${value} (${name.trim()})` : value);

const CASH_LINE: Record<ReminderLang, string> = {
  en: 'Cash at the hostel office',
  ur: 'ہاسٹل آفس میں نقد',
  roman: 'Hostel office mein cash',
};
const BANK_LABEL: Record<ReminderLang, string> = { en: 'Bank', ur: 'بینک', roman: 'Bank' };

export function accountsText(a: PaymentAccounts | null | undefined, lang: ReminderLang): string {
  const lines: string[] = [];
  if (a?.jazzcashNumber?.trim()) lines.push(`JazzCash: ${withName(localPhone(a.jazzcashNumber), a.jazzcashName)}`);
  if (a?.easypaisaNumber?.trim()) lines.push(`Easypaisa: ${withName(localPhone(a.easypaisaNumber), a.easypaisaName)}`);
  if (a?.iban?.trim()) {
    const bank = [a.bankName?.trim(), a.iban.trim(), a.accountTitle?.trim()].filter(Boolean).join(', ');
    lines.push(`${BANK_LABEL[lang]}: ${bank}`);
  }
  if (a?.raastId?.trim()) lines.push(`Raast ID: ${a.raastId.trim()}`);
  lines.push(CASH_LINE[lang]);
  return lines.map((l) => `• ${l}`).join('\n');
}

export const fillTemplate = (template: string, values: Record<string, string>): string =>
  template.replace(/\{(\w+)\}/g, (whole, key: string) => (key in values ? values[key] : whole));

export interface ReminderInput {
  lang: ReminderLang;
  name: string;
  hostel: string;
  amount: number;
  month: number;
  year: number;
  days: number;
  dueDate: Date;
  accounts?: PaymentAccounts | null;
  templates?: ReminderTemplates | null;
}

export function buildReminder(i: ReminderInput): string {
  const template = i.templates?.[i.lang]?.trim() || DEFAULT_TEMPLATES[i.lang];
  return fillTemplate(template, {
    name: i.name,
    hostel: i.hostel,
    amount: reminderAmount(i.amount, i.lang),
    month: reminderMonth(i.month, i.year, i.lang),
    due: dueText(i.days, i.dueDate, i.lang),
    accounts: accountsText(i.accounts, i.lang),
  });
}
