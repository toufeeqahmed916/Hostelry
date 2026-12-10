import i18n from '../i18n';
import { supabase } from './supabase';
import { isMissingInDatabase, throwIfError, UserError } from './errors';
import type { Student, StudentProfile } from '../types';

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
  reminderLanguage: s.reminder_language ?? null,
  notes: s.notes ?? undefined,
  fatherName: s.father_name ?? null,
  guardianPhone: s.guardian_phone ?? null,
  homeAddress: s.home_address ?? null,
  institute: s.institute ?? null,
  emergencyName: s.emergency_name ?? null,
  emergencyPhone: s.emergency_phone ?? null,
  photoPath: s.photo_path ?? null,
  cnicFrontPath: s.cnic_front_path ?? null,
  cnicBackPath: s.cnic_back_path ?? null,
  createdAt: s.created_at,
});

const PROFILE_COLUMNS: Record<keyof StudentProfile, string> = {
  fatherName: 'father_name',
  guardianPhone: 'guardian_phone',
  homeAddress: 'home_address',
  institute: 'institute',
  emergencyName: 'emergency_name',
  emergencyPhone: 'emergency_phone',
  photoPath: 'photo_path',
  cnicFrontPath: 'cnic_front_path',
  cnicBackPath: 'cnic_back_path',
};

const profilePayload = (p: Partial<StudentProfile>) => {
  const out: Record<string, unknown> = {};
  for (const [key, col] of Object.entries(PROFILE_COLUMNS)) {
    const v = p[key as keyof StudentProfile];
    if (v !== undefined) out[col] = typeof v === 'string' && !v.trim() ? null : v;
  }
  return out;
};

// Profile details and photo paths. Needs migration 0010.
export const updateStudentProfile = async (studentId: string, p: Partial<StudentProfile>) => {
  const payload = profilePayload(p);
  if (Object.keys(payload).length === 0) return;
  const { error } = await supabase.from('students').update(payload).eq('id', studentId);
  if (error && isMissingInDatabase(error)) throw new UserError(i18n.t('profile.needsUpdate'));
  throwIfError(error);
};

export const getAllStudents = async (hostelId: string): Promise<Student[]> => {
  const { data, error } = await supabase.from('students').select('*, rooms(name)').eq('hostel_id', hostelId).order('created_at');
  throwIfError(error);
  return (data ?? []).map(mapStudent);
};

export type StudentInput = Omit<Student, 'id' | 'hostelId' | 'createdAt' | 'roomName'>;

// Returns the new tenant's id. Profile details are saved in a second step
// so adding a tenant still works before migration 0010 is run.
export const createStudent = async (hostelId: string, s: StudentInput): Promise<string> => {
  const { data, error } = await supabase.from('students').insert({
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
    // Only sent when chosen, so adding tenants still works before migration 0009.
    ...(s.reminderLanguage ? { reminder_language: s.reminderLanguage } : {}),
  }).select('id').single();
  throwIfError(error);
  const id = data!.id as string;
  const profile = profilePayload(s);
  if (Object.keys(profile).length > 0) {
    const res = await supabase.from('students').update(profile).eq('id', id);
    if (res.error && !isMissingInDatabase(res.error)) throwIfError(res.error);
  }
  return id;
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
  if (s.reminderLanguage !== undefined) payload.reminder_language = s.reminderLanguage;
  let { error } = await supabase.from('students').update(payload).eq('id', studentId);
  // Before migration 0009 the reminder_language column doesn't exist: save the rest.
  if (error && isMissingInDatabase(error) && 'reminder_language' in payload) {
    delete payload.reminder_language;
    ({ error } = await supabase.from('students').update(payload).eq('id', studentId));
  }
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
