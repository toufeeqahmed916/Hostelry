import { supabase } from './supabase';
import { throwIfError } from './errors';
import type { Student } from '../types';

// Tenants are stored in the `students` table (shared with the Expo app).

const mapStudent = (s: any): Student => ({
  id: s.id,
  hostelId: s.hostel_id,
  name: s.name,
  cnic: s.cnic ?? undefined,
  phone: s.phone ?? undefined,
  roomId: s.room_id,
  roomName: s.rooms?.name,
  bed: s.bed,
  rent: s.rent,
  joinDate: s.join_date,
  active: s.active,
  leftMonth: s.left_month,
  leftYear: s.left_year,
  payMethod: s.pay_method,
  notes: s.notes ?? undefined,
  createdAt: s.created_at,
});

export const getAllStudents = async (hostelId: string): Promise<Student[]> => {
  const { data, error } = await supabase.from('students').select('*, rooms(name)').eq('hostel_id', hostelId).order('created_at');
  throwIfError(error);
  return (data ?? []).map(mapStudent);
};

export type StudentInput = Omit<Student, 'id' | 'hostelId' | 'createdAt' | 'roomName'>;

export const createStudent = async (hostelId: string, s: StudentInput) => {
  const { error } = await supabase.from('students').insert({
    hostel_id: hostelId,
    name: s.name,
    cnic: s.cnic,
    phone: s.phone,
    room_id: s.roomId,
    bed: s.bed,
    rent: s.rent,
    join_date: s.joinDate,
    active: s.active,
    pay_method: s.payMethod,
    notes: s.notes,
  });
  throwIfError(error);
};

export const updateStudent = async (studentId: string, s: Partial<Student>) => {
  const payload: Record<string, unknown> = {};
  if (s.name !== undefined) payload.name = s.name;
  if (s.cnic !== undefined) payload.cnic = s.cnic;
  if (s.phone !== undefined) payload.phone = s.phone;
  if (s.roomId !== undefined) payload.room_id = s.roomId;
  if (s.bed !== undefined) payload.bed = s.bed;
  if (s.rent !== undefined) payload.rent = s.rent;
  if (s.joinDate !== undefined) payload.join_date = s.joinDate;
  if (s.payMethod !== undefined) payload.pay_method = s.payMethod;
  if (s.notes !== undefined) payload.notes = s.notes;
  const { error } = await supabase.from('students').update(payload).eq('id', studentId);
  throwIfError(error);
};

// Marking a tenant as left records the calendar month they left, so past
// revenue for months they were present never changes.
export const deactivateStudent = async (studentId: string) => {
  const today = new Date();
  const { error } = await supabase
    .from('students')
    .update({ active: false, left_month: today.getMonth() + 1, left_year: today.getFullYear() })
    .eq('id', studentId);
  throwIfError(error);
};

export const reactivateStudent = async (studentId: string) => {
  const { error } = await supabase.from('students').update({ active: true, left_month: null, left_year: null }).eq('id', studentId);
  throwIfError(error);
};

// There is deliberately no deleteStudent(): a hard delete would cascade
// through payment history. "Mark as left" is the only way a tenant leaves.
