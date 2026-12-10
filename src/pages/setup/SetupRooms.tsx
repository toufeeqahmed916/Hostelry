import { FormEvent, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Field, inputCls } from '../../components/ui/Field';
import { friendlyError, toast } from '../../components/ui/toast';
import { useAuth } from '../../contexts/AuthContext';
import { createRoom, getAllRooms } from '../../lib/rooms';

// Setup step 1: add rooms quickly (name + beds). More details later in Rooms.
export default function SetupRooms() {
  const { t } = useTranslation();
  const { hostel } = useAuth();
  const hostelId = hostel!.id;
  const qc = useQueryClient();
  const rooms = useQuery({ queryKey: ['rooms', hostelId], queryFn: () => getAllRooms(hostelId) });
  const [name, setName] = useState('');
  const [beds, setBeds] = useState('2');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const n = Number(beds);
    if (!name.trim()) return setError(t('setup.roomNameNeeded'));
    if (!Number.isInteger(n) || n < 1 || n > 50) return setError(t('setup.bedsInvalid'));
    if (rooms.data?.some((r) => r.name.trim().toLowerCase() === name.trim().toLowerCase())) return setError(t('setup.roomExists'));
    setSaving(true);
    setError(null);
    try {
      await createRoom(hostelId, { name: name.trim(), beds: n, floor: 1, type: n === 1 ? 'Single' : 'Shared', branch: 'Main Branch' });
      await qc.invalidateQueries({ queryKey: ['rooms', hostelId] });
      // Next room number: 101 -> 102
      setName(/^\d+$/.test(name.trim()) ? String(Number(name.trim()) + 1) : '');
    } catch (err) {
      const m = err instanceof Error ? err.message : '';
      if (m.includes('PLAN_BEDS')) setError(t('errors.planBeds'));
      else toast.error(friendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const total = (rooms.data ?? []).reduce((s, r) => s + r.beds, 0);

  return (
    <div>
      <p className="text-body-sm text-on-surface-variant mb-3">{t('setup.roomsHint')}</p>
      <form noValidate onSubmit={add} className="grid grid-cols-[1fr_90px_auto] gap-2 items-end">
        <Field label={t('setup.roomName')} error={error}>
          <input className={inputCls(error)} value={name} placeholder="101" onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label={t('setup.beds')}>
          <input className={inputCls()} inputMode="numeric" value={beds} onChange={(e) => setBeds(e.target.value.replace(/\D/g, ''))} />
        </Field>
        <button type="submit" disabled={saving} className="mb-3 h-[46px] px-4 rounded-lg bg-primary text-on-primary font-semibold disabled:opacity-60">
          {t('common.add')}
        </button>
      </form>
      {(rooms.data?.length ?? 0) > 0 && (
        <>
          <p className="text-xs text-on-surface-variant mb-2">{t('setup.roomsAdded', { rooms: rooms.data!.length, beds: total })}</p>
          <div className="flex flex-wrap gap-2">
            {rooms.data!.map((r) => (
              <span key={r.id} className="px-3 py-1.5 rounded-full bg-surface-container text-body-sm">
                {r.name} · {t('setup.bedsShort', { count: r.beds })}
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
