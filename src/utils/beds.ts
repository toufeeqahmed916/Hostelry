// Beds are generated labels ("Bed A", "Bed B", ...) based on a room's
// bed count, rather than free text — this is what lets us reliably
// know which beds are taken vs vacant when placing a student or guest.
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export const bedLabel = (index: number): string => `Bed ${LETTERS[index] ?? index + 1}`;

export const allBedsForRoom = (bedCount: number): string[] =>
  Array.from({ length: bedCount }, (_, i) => bedLabel(i));

export interface Occupant {
  id: string;
  bed: string;
  type: 'student' | 'guest';
  name: string;
}

// Returns every occupied bed in a room, from active students AND active
// guests, so a guest's bed can never be double-booked to a student (or
// vice versa) while they're checked in.
export const occupantsForRoom = (
  roomId: string,
  students: { id: string; roomId: string; bed: string; name: string; active: boolean }[],
  guests: { id: string; roomId: string; bed: string; name: string; active: boolean }[]
): Occupant[] => [
  ...students.filter((s) => s.roomId === roomId && s.active).map((s) => ({ id: s.id, bed: s.bed, type: 'student' as const, name: s.name })),
  ...guests.filter((g) => g.roomId === roomId && g.active).map((g) => ({ id: g.id, bed: g.bed, type: 'guest' as const, name: g.name })),
];

// Beds available to assign in a room, optionally keeping one bed
// available even if "occupied" (used when editing the person who
// already holds that bed, so they don't lose their own slot).
export const availableBedsForRoom = (
  bedCount: number,
  occupants: Occupant[],
  keepBed?: string
): string[] => {
  const takenBeds = new Set(occupants.filter((o) => o.bed !== keepBed).map((o) => o.bed));
  return allBedsForRoom(bedCount).filter((b) => !takenBeds.has(b));
};

// Beds are saved as "Bed A"; labels like "Bed {{bed}}" need just "A".
export const bedShort = (bed: string): string => bed.replace(/^bed\s+/i, '');
