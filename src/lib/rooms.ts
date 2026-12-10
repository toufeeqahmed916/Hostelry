import { supabase } from './supabase';
import { throwIfError } from './errors';
import type { Room } from '../types';

const mapRoom = (r: any): Room => ({
  id: r.id,
  hostelId: r.hostel_id,
  name: r.name,
  beds: r.beds,
  floor: r.floor,
  type: r.type,
  branch: r.branch,
  notes: r.notes ?? undefined,
  createdAt: r.created_at,
});

export const getAllRooms = async (hostelId: string): Promise<Room[]> => {
  const { data, error } = await supabase.from('rooms').select('*').eq('hostel_id', hostelId).order('created_at');
  throwIfError(error);
  return (data ?? []).map(mapRoom);
};

export const createRoom = async (hostelId: string, room: Omit<Room, 'id' | 'hostelId' | 'createdAt'>) => {
  const { error } = await supabase.from('rooms').insert({
    hostel_id: hostelId,
    name: room.name,
    beds: room.beds,
    floor: room.floor,
    type: room.type,
    branch: room.branch,
    notes: room.notes,
  });
  throwIfError(error);
};

export const updateRoom = async (roomId: string, room: Partial<Room>) => {
  const { error } = await supabase
    .from('rooms')
    .update({ name: room.name, beds: room.beds, floor: room.floor, type: room.type, branch: room.branch, notes: room.notes })
    .eq('id', roomId);
  throwIfError(error);
};

export const deleteRoom = async (roomId: string) => {
  const { error } = await supabase.from('rooms').delete().eq('id', roomId);
  throwIfError(error);
};
