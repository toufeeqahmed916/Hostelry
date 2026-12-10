import { supabase } from './supabase';
import { isMissingInDatabase, throwIfError } from './errors';
import { isReminderLang, type PaymentAccounts, type ReminderTemplates } from '../domain/reminders';

// The client's own settings that reminders and receipts use:
// where tenants pay (JazzCash, Easypaisa, bank, Raast) and reminder texts.

export interface CollectionSettings {
  accounts: PaymentAccounts;
  templates: ReminderTemplates;
  templatesAvailable: boolean; // false until migration 0009 is run
}

const ACCOUNT_COLUMNS = 'jazzcash_number, jazzcash_name, easypaisa_number, easypaisa_name, bank_name, iban, account_title, raast_id';

const mapAccounts = (r: any): PaymentAccounts => ({
  jazzcashNumber: r?.jazzcash_number ?? null,
  jazzcashName: r?.jazzcash_name ?? null,
  easypaisaNumber: r?.easypaisa_number ?? null,
  easypaisaName: r?.easypaisa_name ?? null,
  bankName: r?.bank_name ?? null,
  iban: r?.iban ?? null,
  accountTitle: r?.account_title ?? null,
  raastId: r?.raast_id ?? null,
});

const mapTemplates = (raw: unknown): ReminderTemplates => {
  const out: ReminderTemplates = {};
  if (raw && typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) if (isReminderLang(k) && typeof v === 'string') out[k] = v;
  }
  return out;
};

const EMPTY: CollectionSettings = { accounts: {}, templates: {}, templatesAvailable: false };

export const getCollectionSettings = async (organizationId: string | null | undefined): Promise<CollectionSettings> => {
  if (!organizationId) return EMPTY;
  const full = await supabase.from('organizations').select(`${ACCOUNT_COLUMNS}, reminder_templates`).eq('id', organizationId).maybeSingle();
  if (!full.error) return { accounts: mapAccounts(full.data), templates: mapTemplates(full.data?.reminder_templates), templatesAvailable: true };
  if (!isMissingInDatabase(full.error)) throw new Error(full.error.message);

  // Migration 0009 not run yet: payment accounts still work.
  const basic = await supabase.from('organizations').select(ACCOUNT_COLUMNS).eq('id', organizationId).maybeSingle();
  if (basic.error) {
    if (isMissingInDatabase(basic.error)) return EMPTY;
    throw new Error(basic.error.message);
  }
  return { accounts: mapAccounts(basic.data), templates: {}, templatesAvailable: false };
};

const blankToNull = (v?: string | null) => (v?.trim() ? v.trim() : null);

export const savePaymentAccounts = async (organizationId: string, a: PaymentAccounts) => {
  const { error } = await supabase
    .from('organizations')
    .update({
      jazzcash_number: blankToNull(a.jazzcashNumber),
      jazzcash_name: blankToNull(a.jazzcashName),
      easypaisa_number: blankToNull(a.easypaisaNumber),
      easypaisa_name: blankToNull(a.easypaisaName),
      bank_name: blankToNull(a.bankName),
      iban: blankToNull(a.iban?.replace(/\s+/g, '').toUpperCase()),
      account_title: blankToNull(a.accountTitle),
      raast_id: blankToNull(a.raastId),
      updated_at: new Date().toISOString(),
    })
    .eq('id', organizationId);
  throwIfError(error);
};

export const saveReminderTemplates = async (organizationId: string, templates: ReminderTemplates) => {
  const clean: ReminderTemplates = {};
  for (const [k, v] of Object.entries(templates)) if (isReminderLang(k) && v?.trim()) clean[k] = v.trim();
  const { error } = await supabase.from('organizations').update({ reminder_templates: clean }).eq('id', organizationId);
  throwIfError(error);
};
