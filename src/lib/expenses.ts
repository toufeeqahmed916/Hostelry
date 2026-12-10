import { supabase } from './supabase';
import { throwIfError } from './errors';
import type { Expense } from '../types';

const mapExpense = (e: any): Expense => ({
  id: e.id,
  hostelId: e.hostel_id,
  category: e.category,
  amount: e.amount,
  description: e.description ?? undefined,
  date: e.date,
  paid: e.paid,
  createdAt: e.created_at,
});

export const getAllExpenses = async (hostelId: string): Promise<Expense[]> => {
  const { data, error } = await supabase.from('expenses').select('*').eq('hostel_id', hostelId).order('date', { ascending: false });
  throwIfError(error);
  return (data ?? []).map(mapExpense);
};

export const createExpense = async (hostelId: string, e: Omit<Expense, 'id' | 'hostelId' | 'createdAt'>) => {
  const { data, error } = await supabase
    .from('expenses')
    .insert({ hostel_id: hostelId, category: e.category, amount: e.amount, description: e.description, date: e.date, paid: e.paid })
    .select()
    .single();
  throwIfError(error);
  return mapExpense(data);
};

export const deleteExpense = async (expenseId: string) => {
  const { error } = await supabase.from('expenses').delete().eq('id', expenseId);
  throwIfError(error);
};
