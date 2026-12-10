import i18n from './index';

// Some values are saved in the database in English (expense category, room
// type, staff role, payment method) because the Expo app reads them too.
// This shows them in the current language without changing what is saved.
export type ValueGroup = 'expenseCategory' | 'roomType' | 'staffRole' | 'payMethod';

const slug = (v: string) => v.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

export const valueLabel = (group: ValueGroup, value: string | null | undefined): string => {
  if (!value) return '';
  return i18n.t(`values.${group}.${slug(value)}`, { defaultValue: value });
};
