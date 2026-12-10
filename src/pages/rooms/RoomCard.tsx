import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { valueLabel } from '../../i18n/labels';
import type { RentStatus } from '../../domain/collection';
import type { Room } from '../../types';
import { allBedsForRoom, type Occupant } from '../../utils/beds';

// One room on the bed map. Every bed is a tile coloured by who is in it
// and whether their rent is paid. Tap an empty bed to put a tenant there.
export type BedTone = RentStatus | 'guest' | 'vacant';

export const BED_TONES: Record<BedTone, { tile: string; dot: string }> = {
  paid: { tile: 'bg-tint-green text-ink-green', dot: 'bg-success-green' },
  due: { tile: 'bg-tint-amber text-ink-amber', dot: 'bg-pending-amber' },
  overdue: { tile: 'bg-tint-red text-ink-red', dot: 'bg-error' },
  guest: { tile: 'bg-tint-blue text-accent-blue', dot: 'bg-accent-blue' },
  vacant: { tile: 'bg-surface-container-low text-on-surface-variant border border-dashed border-outline-variant', dot: 'bg-outline-variant' },
};

export const toneFor = (occ: Occupant | undefined, statusOf: (id: string) => RentStatus): BedTone =>
  !occ ? 'vacant' : occ.type === 'guest' ? 'guest' : statusOf(occ.id);

interface Props {
  room: Room;
  occupants: Occupant[];
  statusOf: (studentId: string) => RentStatus;
  onEdit: () => void;
}

// Bed tiles, shared by the room card and the room page.
export function BedGrid({ room, occupants, statusOf, big }: { room: Room; occupants: Occupant[]; statusOf: (id: string) => RentStatus; big?: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const openBed = (bed: string, occ?: Occupant) => {
    if (!occ) navigate('/students', { state: { openAddForRoom: room.id, bed } });
    else navigate(occ.type === 'guest' ? `/guests/${occ.id}` : `/students/${occ.id}`);
  };
  return (
    <div className={`grid gap-2 ${big ? 'grid-cols-3 sm:grid-cols-4' : 'grid-cols-4'}`}>
      {allBedsForRoom(room.beds).map((bed) => {
        const occ = occupants.find((o) => o.bed === bed);
        const tone = toneFor(occ, statusOf);
        return (
          <button
            key={bed}
            onClick={() => openBed(bed, occ)}
            aria-label={occ ? `${bed}: ${occ.name}, ${t(`bedMap.${tone}`)}` : t('bedMap.addTo', { bed })}
            className={`rounded-xl px-2 text-start flex flex-col justify-between transition-transform active:scale-95 ${big ? 'py-2.5 min-h-[68px]' : 'py-1.5 min-h-[48px]'} ${BED_TONES[tone].tile}`}
          >
            <span className="flex items-center gap-1 text-[10px] font-bold uppercase opacity-80">
              <span className={`w-1.5 h-1.5 rounded-full ${BED_TONES[tone].dot}`} />
              {bed.replace('Bed ', '')}
            </span>
            {occ ? (
              <span className="text-[11px] font-semibold truncate">{occ.name.split(' ')[0]}</span>
            ) : (
              <span className="material-symbols-outlined" style={{ fontSize: 16 }}>add</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// Room card: name, how full it is (bar), then the beds.
export default function RoomCard({ room, occupants, statusOf, onEdit }: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const vacant = room.beds - occupants.length;
  const pct = room.beds ? Math.round((occupants.length / room.beds) * 100) : 0;

  return (
    <div className="bg-surface-card rounded-3xl p-md custom-shadow">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate(`/rooms/${room.id}`)} className="flex items-center gap-3 flex-1 min-w-0 text-start">
          <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 text-white flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined" style={{ fontSize: 22 }}>bed</span>
          </span>
          <span className="min-w-0">
            <span className="block font-bold text-body-md truncate">{room.name}</span>
            <span className="block text-xs text-on-surface-variant truncate">
              {[valueLabel('roomType', room.type), t('rooms.floorN', { floor: room.floor })].join(' · ')}
            </span>
          </span>
        </button>
        <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${vacant > 0 ? 'bg-success-green/10 text-success-green' : 'bg-surface-container text-on-surface-variant'}`}>
          {vacant > 0 ? t('rooms.vacantCount', { count: vacant }) : t('rooms.full')}
        </span>
        <button onClick={onEdit} aria-label={t('common.edit')} className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined" style={{ fontSize: 16 }}>edit</span>
        </button>
      </div>

      <div className="flex items-center gap-2 mt-3">
        <div className="flex-1 h-1.5 rounded-full bg-surface-container overflow-hidden">
          <div className={`h-full rounded-full ${vacant > 0 ? 'bg-on-surface' : 'bg-success-green'}`} style={{ width: `${pct}%` }} />
        </div>
        <span className="text-[11px] font-semibold text-on-surface-variant">{t('rooms.bedsOf', { used: occupants.length, total: room.beds })}</span>
      </div>

      <div className="mt-3">
        <BedGrid room={room} occupants={occupants} statusOf={statusOf} />
      </div>
    </div>
  );
}

export function BedLegend() {
  const { t } = useTranslation();
  const tones: BedTone[] = ['paid', 'due', 'overdue', 'guest', 'vacant'];
  return (
    <div className="flex gap-x-3 gap-y-1.5 overflow-x-auto no-scrollbar text-[11px] text-on-surface-variant">
      {tones.map((tone) => (
        <span key={tone} className="flex items-center gap-1.5 shrink-0">
          <span className={`w-2.5 h-2.5 rounded-full ${BED_TONES[tone].dot}`} />
          {t(`bedMap.${tone}`)}
        </span>
      ))}
    </div>
  );
}
