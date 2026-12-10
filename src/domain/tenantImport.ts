import { normalizeCnic, normalizePhone, todayISO, validateCnic, validatePhone } from './validation';
import { allBedsForRoom, bedLabel } from '../utils/beds';
import type { Room } from '../types';

// Checks an Excel/CSV list of tenants before anything is saved.
// Columns (header row, any order, not case sensitive):
//   name*, phone, cnic, room*, bed, rent*, join_date*, deposit
// Rooms must already exist (matched by name). An empty bed takes the
// first free one. Dates: 2026-03-15, 15/03/2026 or 15-03-2026.

export const IMPORT_COLUMNS = ['name', 'phone', 'cnic', 'room', 'bed', 'rent', 'join_date', 'deposit'] as const;
export const TEMPLATE_ROWS = [
  [...IMPORT_COLUMNS],
  ['Ali Raza', '0300-1234567', '35202-1234567-1', 'Room 1', 'A', '12000', '2026-01-05', '10000'],
  ['Usman Khan', '', '', 'Room 1', '', '12000', '15/02/2026', '0'],
];

export interface ImportRow {
  line: number; // line in the file (header = 1)
  name: string;
  phone?: string;
  cnic?: string;
  roomId: string;
  roomName: string;
  bed: string;
  rent: number;
  joinDate: string;
  deposit: number;
}

export interface ImportProblem {
  line: number;
  message: string;
}

export interface ImportMessages {
  missingColumns: (cols: string) => string;
  nameMissing: string;
  roomNotFound: (room: string) => string;
  bedNotFound: (bed: string, room: string) => string;
  bedTaken: (bed: string, room: string) => string;
  roomFull: (room: string) => string;
  rentInvalid: string;
  depositInvalid: string;
  dateInvalid: string;
  dateFuture: string;
}

const money = (s: string): number | null => {
  const clean = s.replace(/[,\s]|rs\.?/gi, '');
  if (clean === '') return 0;
  return /^\d+$/.test(clean) ? Number(clean) : null;
};

export const parseDate = (s: string): string | null => {
  const t = s.trim();
  let y: number, m: number, d: number;
  let match = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (match) [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  else if ((match = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/))) [d, m, y] = [Number(match[1]), Number(match[2]), Number(match[3])];
  else return null;
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};

// "A", "a", "Bed A", "1" -> "Bed A"
const toBed = (s: string): string | null => {
  const t = s.trim().replace(/^bed\s*/i, '');
  if (/^[a-z]$/i.test(t)) return `Bed ${t.toUpperCase()}`;
  if (/^\d+$/.test(t) && Number(t) >= 1) return bedLabel(Number(t) - 1);
  return null;
};

export function checkImport(
  table: string[][],
  rooms: Room[],
  takenBeds: { roomId: string; bed: string }[],
  msg: ImportMessages,
  today: string = todayISO()
): { rows: ImportRow[]; problems: ImportProblem[] } {
  const header = (table[0] ?? []).map((h) => h.trim().toLowerCase().replace(/[\s-]+/g, '_'));
  const required = ['name', 'room', 'rent', 'join_date'];
  const missing = required.filter((c) => !header.includes(c));
  if (missing.length) return { rows: [], problems: [{ line: 1, message: msg.missingColumns(missing.join(', ')) }] };

  const col = (r: string[], name: string) => (r[header.indexOf(name)] ?? '').trim();
  const roomByName = new Map(rooms.map((r) => [r.name.trim().toLowerCase(), r]));
  const taken = new Set(takenBeds.map((b) => `${b.roomId}|${b.bed}`));
  const rows: ImportRow[] = [];
  const problems: ImportProblem[] = [];

  table.slice(1).forEach((r, i) => {
    const line = i + 2;
    const errs: string[] = [];
    const name = col(r, 'name');
    if (!name) errs.push(msg.nameMissing);

    const phoneErr = validatePhone(col(r, 'phone'));
    if (phoneErr) errs.push(phoneErr);
    const cnicErr = validateCnic(col(r, 'cnic'));
    if (cnicErr) errs.push(cnicErr);

    const rent = money(col(r, 'rent'));
    if (rent === null || rent <= 0) errs.push(msg.rentInvalid);
    const deposit = money(col(r, 'deposit'));
    if (deposit === null) errs.push(msg.depositInvalid);

    const joinDate = parseDate(col(r, 'join_date'));
    if (!joinDate) errs.push(msg.dateInvalid);
    else if (joinDate > today) errs.push(msg.dateFuture);

    const roomName = col(r, 'room');
    const room = roomByName.get(roomName.toLowerCase());
    let bed = '';
    if (!room) errs.push(msg.roomNotFound(roomName));
    else {
      const all = allBedsForRoom(room.beds);
      const wanted = col(r, 'bed');
      if (wanted) {
        const b = toBed(wanted);
        if (!b || !all.includes(b)) errs.push(msg.bedNotFound(wanted, room.name));
        else if (taken.has(`${room.id}|${b}`)) errs.push(msg.bedTaken(b, room.name));
        else bed = b;
      } else {
        bed = all.find((b) => !taken.has(`${room.id}|${b}`)) ?? '';
        if (!bed) errs.push(msg.roomFull(room.name));
      }
    }

    if (errs.length) {
      problems.push({ line, message: errs.join(' · ') });
      return;
    }
    taken.add(`${room!.id}|${bed}`);
    rows.push({
      line,
      name,
      phone: normalizePhone(col(r, 'phone')) || undefined,
      cnic: col(r, 'cnic') ? normalizeCnic(col(r, 'cnic')) : undefined,
      roomId: room!.id,
      roomName: room!.name,
      bed,
      rent: rent!,
      joinDate: joinDate!,
      deposit: deposit!,
    });
  });
  return { rows, problems };
}
