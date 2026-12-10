import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import Overlay from './ui/Overlay';
import { useAuth } from '../contexts/AuthContext';
import { searchAll, type SearchResult } from '../domain/search';
import { getAllStudents } from '../lib/tenants';
import { getAllGuests } from '../lib/guests';
import { getAllStaff } from '../lib/staff';
import { getAllRooms } from '../lib/rooms';

// Search everything from anywhere: Ctrl+K (or Cmd+K) on a computer, the
// search button in the top bar on phones. Works offline on saved data.

let openSearch: (() => void) | null = null;
export const showSearch = () => openSearch?.();

const ICON: Record<SearchResult['kind'], string> = { tenant: 'person', guest: 'hotel', staff: 'badge', room: 'bed' };

export default function GlobalSearch() {
  const { t } = useTranslation();
  const { hostel } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const hostelId = hostel?.id ?? '';

  useEffect(() => {
    openSearch = () => setOpen(true);
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => { openSearch = null; window.removeEventListener('keydown', onKey); };
  }, []);

  useEffect(() => {
    if (open) { setQ(''); setActive(0); window.setTimeout(() => input.current?.focus(), 30); }
  }, [open]);

  const enabled = open && !!hostelId;
  const students = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId), enabled }).data ?? [];
  const guests = useQuery({ queryKey: ['guests', hostelId], queryFn: () => getAllGuests(hostelId), enabled }).data ?? [];
  const staff = useQuery({ queryKey: ['staff', hostelId], queryFn: () => getAllStaff(hostelId), enabled }).data ?? [];
  const rooms = useQuery({ queryKey: ['rooms', hostelId], queryFn: () => getAllRooms(hostelId), enabled }).data ?? [];

  const results = useMemo(
    () => searchAll(q, { students, guests, staff, rooms }, { room: (name) => t('search.room', { room: name }), left: t('search.left'), staff: t('nav.staff') }),
    [q, students, guests, staff, rooms, t]
  );

  if (!open) return null;

  const go = (r?: SearchResult) => {
    if (!r) return;
    setOpen(false);
    navigate(r.to);
  };

  return (
    <Overlay onClose={() => setOpen(false)} className="items-start p-3 md:pt-[12vh]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('search.title')}
        className="w-full max-w-xl bg-surface-card rounded-2xl custom-shadow overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-4 border-b border-border-subtle">
          <span className="material-symbols-outlined text-on-surface-variant">search</span>
          <input
            ref={input}
            value={q}
            onChange={(e) => { setQ(e.target.value); setActive(0); }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
              if (e.key === 'Enter') go(results[active]);
            }}
            placeholder={t('search.placeholder')}
            className="flex-1 h-14 bg-transparent focus:outline-none text-body-md"
            type="search"
            enterKeyHint="search"
          />
          <kbd className="hidden md:block text-[10px] text-on-surface-variant border border-border-subtle rounded px-1.5 py-0.5">Esc</kbd>
        </div>
        <ul className="max-h-[60vh] overflow-y-auto py-1" role="listbox">
          {q.trim().length < 2 ? (
            <li className="px-4 py-6 text-center text-body-sm text-on-surface-variant">{t('search.hint')}</li>
          ) : results.length === 0 ? (
            <li className="px-4 py-6 text-center text-body-sm text-on-surface-variant">{t('search.none')}</li>
          ) : (
            results.map((r, i) => (
              <li key={`${r.kind}-${r.id}`} role="option" aria-selected={i === active}>
                <button
                  onClick={() => go(r)}
                  onMouseEnter={() => setActive(i)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-start ${i === active ? 'bg-surface-container-low' : ''} ${r.active ? '' : 'opacity-60'}`}
                >
                  <span className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined" style={{ fontSize: 18 }}>{ICON[r.kind]}</span>
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-body-sm font-semibold truncate">{r.title}</span>
                    {r.subtitle && <span className="block text-xs text-on-surface-variant truncate">{r.subtitle}</span>}
                  </span>
                  <span className="text-[11px] text-on-surface-variant">{t(`search.kinds.${r.kind}`)}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </Overlay>
  );
}
