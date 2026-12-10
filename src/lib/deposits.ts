import { supabase } from './supabase';
import { isMissingInDatabase, throwIfError, todayISO } from './errors';
import type { DepositEntry } from '../types';

// Security deposit ledger (table deposit_entries, migration 0010).

const map = (r: any): DepositEntry => ({
  id: r.id,
  hostelId: r.hostel_id,
  studentId: r.student_id,
  kind: r.kind,
  amount: r.amount,
  reason: r.reason ?? null,
  entryDate: r.entry_date,
  createdAt: r.created_at,
});

// Empty list (not an error) before migration 0010 is run.
export const getDepositEntries = async (hostelId: string): Promise<DepositEntry[]> => {
  const { data, error } = await supabase.from('deposit_entries').select('*').eq('hostel_id', hostelId).order('entry_date').order('created_at');
  if (error && isMissingInDatabase(error)) return [];
  throwIfError(error);
  return (data ?? []).map(map);
};

export const addDepositEntry = async (
  hostelId: string,
  studentId: string,
  kind: DepositEntry['kind'],
  amount: number,
  reason?: string | null,
  entryDate: string = todayISO()
) => {
  if (amount <= 0) return;
  const { error } = await supabase
    .from('deposit_entries')
    .insert({ hostel_id: hostelId, student_id: studentId, kind, amount: Math.round(amount), reason: reason?.trim() || null, entry_date: entryDate });
  throwIfError(error);
};

export const deleteDepositEntry = async (id: string) => {
  const { error } = await supabase.from('deposit_entries').delete().eq('id', id);
  throwIfError(error);
};
