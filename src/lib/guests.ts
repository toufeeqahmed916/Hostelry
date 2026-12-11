import { supabase } from './supabase';
import { isMissingInDatabase, throwIfError } from './errors';
import type { Guest } from '../types';

const mapGuest = (g: any): Guest => ({
  id: g.id,
  hostelId: g.hostel_id,
  name: g.name,
  phone: g.phone ?? undefined,
  cnic: g.cnic ?? undefined,
  roomId: g.room_id,
  roomName: g.rooms?.name,
  bed: g.bed,
  dailyRate: g.daily_rate,
  days: g.days,
  totalAmount: g.total_amount,
  checkInDate: g.check_in_date,
  checkOutDate: g.check_out_date,
  active: g.active,
  notes: g.notes ?? undefined,
  fatherName: g.father_name ?? null,
  homeAddress: g.home_address ?? null,
  createdAt: g.created_at,
});

export const getAllGuests = async (hostelId: string): Promise<Guest[]> => {
  const { data, error } = await supabase
    .from('guests')
    .select('*, rooms(name)')
    .eq('hostel_id', hostelId)
    .order('created_at', { ascending: false });
  throwIfError(error);
  return (data ?? []).map(mapGuest);
};

export const createGuest = async (hostelId: string, g: Omit<Guest, 'id' | 'hostelId' | 'createdAt' | 'roomName'>) => {
  const { data, error } = await supabase.from('guests').insert({
    hostel_id: hostelId,
    name: g.name,
    phone: g.phone,
    cnic: g.cnic,
    room_id: g.roomId,
    bed: g.bed,
    daily_rate: g.dailyRate,
    days: g.days,
    total_amount: g.totalAmount,
    check_in_date: g.checkInDate,
    check_out_date: g.checkOutDate,
    active: g.active,
    notes: g.notes,
  }).select('id').single();
  throwIfError(error);
  // Father's name and address (for the Hotel Eye register) are saved apart,
  // so adding a guest still works before migration 0015 is run.
  const extra = { father_name: g.fatherName?.trim() || null, home_address: g.homeAddress?.trim() || null };
  if (data?.id && (extra.father_name || extra.home_address)) {
    const { error: e2 } = await supabase.from('guests').update(extra).eq('id', data.id);
    if (e2 && !isMissingInDatabase(e2)) throwIfError(e2);
  }
};

export const checkOutGuest = async (guestId: string) => {
  const { error } = await supabase.from('guests').update({ active: false }).eq('id', guestId);
  throwIfError(error);
};

export const deleteGuest = async (guestId: string) => {
  const { error } = await supabase.from('guests').delete().eq('id', guestId);
  throwIfError(error);
};
