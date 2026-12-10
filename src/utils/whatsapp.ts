import i18n from '../i18n';
import { formatPKR } from './format';

// Normalizes a Pakistani phone number (however it was typed —
// "0300...", "+92300...", "92300...") into the digits-only format
// wa.me links need.
export const toWhatsAppNumber = (phone?: string | null): string | null => {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('0')) digits = '92' + digits.slice(1);
  else if (!digits.startsWith('92')) digits = '92' + digits;
  return digits;
};

// Messages go out in the language the owner is using the app in.
export const rentReminderMessage = (name: string, amount: number, monthLabel: string, year: number): string =>
  i18n.t('whatsapp.rentReminder', { name, amount: formatPKR(amount), month: `${monthLabel} ${year}` });

// Guests pay in full at check-in, so this is a stay confirmation, not a
// payment reminder.
export const guestStayMessage = (name: string, amount: number, days: number): string =>
  i18n.t('whatsapp.guestStay', { name, amount: formatPKR(amount), count: days });

export const buildWhatsAppLink = (phone: string | undefined | null, message: string): string | null => {
  const number = toWhatsAppNumber(phone);
  if (!number) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
};
