import { describe, expect, it } from 'vitest';
import { parseCsv, toCsv } from './csv';
import { checkImport, parseDate, type ImportMessages } from './tenantImport';
import type { Room } from '../types';

const msg: ImportMessages = {
  missingColumns: (c) => `missing ${c}`,
  nameMissing: 'name',
  roomNotFound: (r) => `no room ${r}`,
  bedNotFound: (b) => `no bed ${b}`,
  bedTaken: (b) => `taken ${b}`,
  roomFull: (r) => `full ${r}`,
  rentInvalid: 'rent',
  depositInvalid: 'deposit',
  dateInvalid: 'date',
  dateFuture: 'future',
};

const room = (id: string, name: string, beds: number): Room => ({ id, hostelId: 'h', name, beds, floor: 1, type: 'Shared', branch: '', createdAt: '' });
const rooms = [room('r1', 'Room 1', 2), room('r2', 'Room 2', 1)];

describe('csv', () => {
  it('round-trips quotes, commas and new lines', () => {
    const rows = [['name', 'note'], ['Ali, Raza', 'said "hi"\nbye']];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });
  it('reads semicolon files and skips empty lines', () => {
    expect(parseCsv('a;b\r\n\r\n1;2\r\n')).toEqual([['a', 'b'], ['1', '2']]);
  });
});

describe('parseDate', () => {
  it('reads common date styles', () => {
    expect(parseDate('2026-03-05')).toBe('2026-03-05');
    expect(parseDate('5/3/2026')).toBe('2026-03-05');
    expect(parseDate('31-02-2026')).toBeNull();
  });
});

describe('checkImport', () => {
  const header = ['Name', 'Phone', 'Room', 'Bed', 'Rent', 'Join Date', 'Deposit'];
  it('accepts good rows and fills in a free bed', () => {
    const { rows, problems } = checkImport(
      [header, ['Ali', '0300-1234567', 'room 1', '', '12,000', '05/01/2026', '5000'], ['Umar', '', 'Room 2', '1', '12000', '2026-01-06', '']],
      rooms, [{ roomId: 'r1', bed: 'Bed A' }], msg, '2026-03-01'
    );
    expect(problems).toEqual([]);
    expect(rows.map((r) => [r.roomId, r.bed])).toEqual([['r1', 'Bed B'], ['r2', 'Bed A']]);
    expect(rows[0]).toMatchObject({ phone: '923001234567', rent: 12000, joinDate: '2026-01-05', deposit: 5000 });
    expect(rows[1].deposit).toBe(0);
  });
  it('reports each bad line with its line number', () => {
    const { rows, problems } = checkImport(
      [header, ['', '123', 'Room 9', '', 'abc', 'tomorrow', ''], ['Bilal', '', 'Room 2', 'A', '9000', '2026-01-01', '0'], ['Zain', '', 'Room 2', '', '9000', '2026-01-01', '0']],
      rooms, [], msg, '2026-03-01'
    );
    expect(rows.map((r) => r.name)).toEqual(['Bilal']);
    expect(problems.map((p) => p.line)).toEqual([2, 4]);
    expect(problems[0].message).toContain('no room Room 9');
    expect(problems[1].message).toBe('full Room 2');
  });
  it('needs the main columns', () => {
    expect(checkImport([['name', 'phone']], rooms, [], msg).problems[0].message).toBe('missing room, rent, join_date');
  });
  it('rejects future joining dates', () => {
    const { problems } = checkImport([header, ['Ali', '', 'Room 2', '', '9000', '2026-05-01', '']], rooms, [], msg, '2026-03-01');
    expect(problems[0].message).toBe('future');
  });
});
