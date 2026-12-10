import { getCountry } from '../config/country';
import { currentLanguage } from '../i18n';

// Money, dates and month names in the current language.
// English: "Rs 12,500", "05 Mar 2026", "March".
// Urdu:    "12,500 روپے", "05 مارچ 2026", "مارچ".
// Digits stay 0-9 in both languages (that's what people write on receipts).

const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_UR = ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'];

export const formatNumber = (n: number): string => Math.round(n).toLocaleString(getCountry().currency.locale);

export const formatPKR = (amount: number): string => {
  const n = formatNumber(amount);
  return currentLanguage() === 'ur' ? `${n} روپے` : `${getCountry().currency.symbol} ${n}`;
};

// Same as above but in a fixed language (receipts are printed in the
// tenant's language, whatever language the owner is using).
export const formatMoneyIn = (lang: 'en' | 'ur', amount: number): string => {
  const n = formatNumber(amount);
  return lang === 'ur' ? `${n} روپے` : `${getCountry().currency.symbol} ${n}`;
};
export const monthNameIn = (lang: 'en' | 'ur', month: number): string => (lang === 'ur' ? MONTHS_UR : MONTHS_EN)[month - 1] ?? '';

export const monthName = (month: number): string => (currentLanguage() === 'ur' ? MONTHS_UR : MONTHS_EN)[month - 1] ?? '';

// Urdu month names are already short, so they are not cut.
export const monthShort = (month: number): string => (currentLanguage() === 'ur' ? monthName(month) : monthName(month).slice(0, 3));

const parse = (iso: string | Date): Date | null => {
  if (!iso) return null;
  const d = iso instanceof Date ? iso : /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00`) : new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
};

// "05 Mar 2026" / "05 مارچ 2026"
export const formatDate = (iso: string | Date): string => {
  const d = parse(iso);
  if (!d) return '';
  return `${String(d.getDate()).padStart(2, '0')} ${monthShort(d.getMonth() + 1)} ${d.getFullYear()}`;
};

export const formatDateIn = (lang: 'en' | 'ur', iso: string): string => {
  const d = parse(iso);
  if (!d) return '';
  const m = monthNameIn(lang, d.getMonth() + 1);
  return `${String(d.getDate()).padStart(2, '0')} ${lang === 'ur' ? m : m.slice(0, 3)} ${d.getFullYear()}`;
};

// "5 Mar" / "5 مارچ"
export const formatDayMonth = (iso: string | Date): string => {
  const d = parse(iso);
  return d ? `${d.getDate()} ${monthShort(d.getMonth() + 1)}` : '';
};

export const formatTime = (iso: string | Date): string => {
  const d = parse(iso);
  if (!d) return '';
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const pm = h >= 12;
  const h12 = h % 12 || 12;
  return currentLanguage() === 'ur' ? `${h12}:${m} ${pm ? 'شام' : 'صبح'}` : `${h12}:${m} ${pm ? 'PM' : 'AM'}`;
};

export const getInitials = (name: string): string =>
  name.split(' ').filter(Boolean).map((n) => n[0]).join('').toUpperCase().slice(0, 2);
