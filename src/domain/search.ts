import type { Guest, Room, Staff, Student } from '../types';

// One search box for everything: tenants, guests, staff and rooms.
// Matches name, room, phone (any way it is typed) and CNIC (with or without dashes).

export interface SearchResult {
  kind: 'tenant' | 'guest' | 'staff' | 'room';
  id: string;
  title: string;
  subtitle: string; // room / phone etc, already in display form
  to: string;
  active: boolean;
  score: number;
}

const digits = (s?: string | null) => (s ?? '').replace(/\D/g, '');
// "0300-1234567", "+92 300 1234567" and "923001234567" all become "3001234567".
const phoneKey = (s?: string | null) => {
  const d = digits(s);
  return d.startsWith('92') ? d.slice(2) : d.startsWith('0') ? d.slice(1) : d;
};

function score(query: string, qDigits: string, fields: { text: (string | undefined | null)[]; phones: (string | undefined | null)[]; ids: (string | undefined | null)[] }): number {
  let best = 0;
  for (const raw of fields.text) {
    const t = (raw ?? '').toLowerCase();
    if (!t) continue;
    if (t === query) best = Math.max(best, 100);
    else if (t.startsWith(query)) best = Math.max(best, 80);
    else if (t.split(/\s+/).some((w) => w.startsWith(query))) best = Math.max(best, 60);
    else if (t.includes(query)) best = Math.max(best, 40);
  }
  if (qDigits.length >= 4) {
    const qp = phoneKey(qDigits);
    if (fields.phones.some((p) => p && phoneKey(p).includes(qp))) best = Math.max(best, 70);
    if (fields.ids.some((c) => c && digits(c).includes(qDigits))) best = Math.max(best, 70);
  }
  return best;
}

export function searchAll(
  q: string,
  data: { students: Student[]; guests: Guest[]; staff: Staff[]; rooms: Room[] },
  labels: { room: (name: string) => string; left: string; staff: string },
  limit = 20
): SearchResult[] {
  const query = q.trim().toLowerCase();
  if (query.length < 2) return [];
  const qDigits = digits(query);
  const out: SearchResult[] = [];
  const add = (r: Omit<SearchResult, 'score'>, s: number) => { if (s > 0) out.push({ ...r, score: s + (r.active ? 5 : 0) }); };

  for (const s of data.students) {
    add(
      { kind: 'tenant', id: s.id, title: s.name, subtitle: [s.roomName && labels.room(s.roomName), s.bed, !s.active && labels.left].filter(Boolean).join(' · '), to: `/students/${s.id}`, active: s.active },
      score(query, qDigits, { text: [s.name, s.roomName, s.fatherName, s.institute], phones: [s.phone, s.guardianPhone], ids: [s.cnic] })
    );
  }
  for (const g of data.guests) {
    add(
      { kind: 'guest', id: g.id, title: g.name, subtitle: [g.roomName && labels.room(g.roomName), g.bed].filter(Boolean).join(' · '), to: `/guests/${g.id}`, active: g.active },
      score(query, qDigits, { text: [g.name, g.roomName], phones: [g.phone], ids: [g.cnic] })
    );
  }
  for (const st of data.staff) {
    add(
      { kind: 'staff', id: st.id, title: st.name, subtitle: st.role || labels.staff, to: `/staff/${st.id}`, active: st.active },
      score(query, qDigits, { text: [st.name, st.role], phones: [st.phone], ids: [] })
    );
  }
  for (const r of data.rooms) {
    add({ kind: 'room', id: r.id, title: labels.room(r.name), subtitle: r.branch || '', to: `/rooms/${r.id}`, active: true }, score(query, qDigits, { text: [r.name], phones: [], ids: [] }));
  }
  return out.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit);
}
