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

export const rentReminderMessage = (name: string, amount: number, monthLabel: string, year: number): string =>
  `Assalam o Alaikum ${name},\n\nYour rent of Rs ${Math.round(amount).toLocaleString('en-PK')} for ${monthLabel} ${year} is due. Please pay at your earliest convenience.\n\nJazakAllah Khair.`;

// Guests pay in full at check-in, so this is a stay confirmation, not a
// payment reminder (the app reuses the rent-due wording for guests too,
// which reads oddly for someone who's already paid — this fixes that).
export const guestStayMessage = (name: string, amount: number, days: number): string =>
  `Assalam o Alaikum ${name},\n\nThank you for staying with us for ${days} day${days > 1 ? 's' : ''}! Your payment of Rs ${Math.round(amount).toLocaleString('en-PK')} has been received in full.\n\nWe hope you have a pleasant stay. JazakAllah Khair.`;

export const buildWhatsAppLink = (phone: string | undefined | null, message: string): string | null => {
  const number = toWhatsAppNumber(phone);
  if (!number) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
};
