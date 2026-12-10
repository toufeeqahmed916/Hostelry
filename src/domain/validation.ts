import { getCountry, type CountryCode } from '../config/country';
import i18n from '../i18n';
import { formatPKR } from '../utils/format';

// ============================================================
// Form validation and normalisation. Each validator returns an error
// message (in the current language) or null when the value is fine.
// Phone: typed as 03XX-XXXXXXX, stored as 923XXXXXXXXX.
// CNIC: typed with or without dashes, stored as XXXXX-XXXXXXX-X.
// ============================================================

const digitsOnly = (v: string) => v.replace(/\D/g, '');

// Turns any way a Pakistani mobile is typed ("0300 1234567", "+92 300...",
// "923001234567", "3001234567") into the local 11-digit form "03001234567".
export const toLocalPhone = (value: string, country: CountryCode = 'PK'): string => {
  const cc = getCountry(country).phone.countryCode;
  let digits = digitsOnly(value);
  if (digits.startsWith('00' + cc)) digits = digits.slice(2 + cc.length);
  else if (digits.startsWith(cc) && digits.length === cc.length + 10) digits = digits.slice(cc.length);
  if (digits.length === 10 && digits.startsWith('3')) digits = '0' + digits;
  return digits;
};

export const validatePhone = (value: string, { required = false, country = 'PK' as CountryCode } = {}): string | null => {
  if (!value.trim()) return required ? i18n.t('validation.phoneRequired') : null;
  const { localPattern, example } = getCountry(country).phone;
  return localPattern.test(toLocalPhone(value, country)) ? null : i18n.t('validation.phoneInvalid', { example });
};

// Stored form: country code + number, digits only ("923001234567").
export const normalizePhone = (value: string, country: CountryCode = 'PK'): string => {
  if (!value.trim()) return '';
  const local = toLocalPhone(value, country);
  return getCountry(country).phone.countryCode + local.replace(/^0/, '');
};

// Display form: "0300-1234567". Works for both old rows ("0300...") and
// new rows ("92300...").
export const formatPhone = (value?: string | null, country: CountryCode = 'PK'): string => {
  if (!value) return '';
  const local = toLocalPhone(value, country);
  return getCountry(country).phone.localPattern.test(local) ? `${local.slice(0, 4)}-${local.slice(4)}` : value;
};

export const validateCnic = (value: string, { required = false, country = 'PK' as CountryCode } = {}): string | null => {
  if (!value.trim()) return required ? i18n.t('validation.cnicRequired') : null;
  const { digits, example } = getCountry(country).nationalId;
  return digitsOnly(value).length === digits ? null : i18n.t('validation.cnicInvalid', { digits, example });
};

export const normalizeCnic = (value: string): string => {
  const d = digitsOnly(value);
  if (d.length !== 13) return value.trim();
  return `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}`;
};

// Formats while typing: "3520212345671" -> "35202-1234567-1".
export const formatCnicInput = (value: string): string => {
  const d = digitsOnly(value).slice(0, 13);
  if (d.length <= 5) return d;
  if (d.length <= 12) return `${d.slice(0, 5)}-${d.slice(5)}`;
  return `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}`;
};

// Rupee amounts: whole numbers only, no paisa.
export const validateAmount = (
  value: number,
  { label = i18n.t('common.amount'), allowZero = false, max }: { label?: string; allowZero?: boolean; max?: number } = {}
): string | null => {
  if (!Number.isFinite(value)) return i18n.t('validation.notNumber', { label });
  if (!Number.isInteger(value)) return i18n.t('validation.wholeRupees', { label });
  if (value < 0) return i18n.t('validation.negative', { label });
  if (value === 0 && !allowZero) return i18n.t('validation.moreThanZero', { label });
  if (max !== undefined && value > max) return i18n.t('validation.tooMuch', { label, max: formatPKR(max) });
  return null;
};

// YYYY-MM-DD of today in local time (not UTC, so it's right after midnight in Pakistan).
export const todayISO = (today: Date = new Date()): string => {
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, '0');
  const d = String(today.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const validatePastDate = (
  value: string,
  { label = i18n.t('common.date'), required = true, today = new Date() }: { label?: string; required?: boolean; today?: Date } = {}
): string | null => {
  if (!value) return required ? i18n.t('validation.required', { label }) : null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return i18n.t('validation.badDate', { label });
  return value > todayISO(today) ? i18n.t('validation.futureDate', { label }) : null;
};

export const validateRequired = (value: string, label: string): string | null =>
  value.trim() ? null : i18n.t('validation.required', { label });

// Returns only the fields that have an error.
export const collectErrors = <K extends string>(checks: Record<K, string | null>): Partial<Record<K, string>> =>
  Object.fromEntries(Object.entries(checks).filter(([, v]) => v)) as Partial<Record<K, string>>;
