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

interface Props {
  room: Room;
  occupants: Occupant[];
  statusOf: (studentId: string) => RentStatus;
  onEdit: () => void;
  onDelete: () => void;
}

export default function RoomCard({ room, occupants, statusOf, onEdit, onDelete }: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const beds = allBedsForRoom(room.beds);
  const vacant = beds.length - occupants.length;

  const openBed = (bed: string, occ?: Occupant) => {
    if (!occ) navigate('/students', { state: { openAddForRoom: room.id, bed } });
    else navigate(occ.type === 'guest' ? `/guests/${occ.id}` : `/students/${occ.id}`);
  };

  return (
    <div className="bg-surface-card rounded-2xl p-md custom-shadow">
      <div className="flex items-start justify-between gap-2">
        <button onClick={() => navigate(`/rooms/${room.id}`)} className="text-start min-w-0">
          <h3 className="font-headline-sm text-headline-sm truncate">{room.name}</h3>
          <p className="text-xs text-on-surface-variant mt-0.5">
            {[valueLabel('roomType', room.type), t('rooms.floorN', { floor: room.floor })].join(' · ')}
          </p>
        </button>
        <div className="flex items-center gap-1 shrink-0">
          <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${vacant > 0 ? 'bg-success-green/10 text-success-green' : 'bg-surface-container text-on-surface-variant'}`}>
            {t('rooms.vacantCount', { count: vacant })}
          </span>
          <button onClick={onEdit} aria-label={t('common.edit')} className="p-1.5 rounded-full hover:bg-surface-container">
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>edit</span>
          </button>
          <button onClick={onDelete} aria-label={t('common.delete')} className="p-1.5 rounded-full hover:bg-surface-container">
            <span className="material-symbols-outlined text-error" style={{ fontSize: 18 }}>delete</span>
          </button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {beds.map((bed) => {
          const occ = occupants.find((o) => o.bed === bed);
          const tone: BedTone = !occ ? 'vacant' : occ.type === 'guest' ? 'guest' : statusOf(occ.id);
          return (
            <button
              key={bed}
              onClick={() => openBed(bed, occ)}
              aria-label={occ ? `${bed}: ${occ.name}, ${t(`bedMap.${tone}`)}` : t('bedMap.addTo', { bed })}
              className={`rounded-xl px-2 py-2 text-start min-h-[56px] flex flex-col justify-between transition-transform active:scale-95 ${BED_TONES[tone].tile}`}
            >
              <span className="flex items-center gap-1 text-[10px] font-semibold uppercase opacity-80">
                <span className={`w-1.5 h-1.5 rounded-full ${BED_TONES[tone].dot}`} />
                {bed.replace('Bed ', '')}
              </span>
              {occ ? (
                <span className="text-xs font-semibold truncate">{occ.name}</span>
              ) : (
                <span className="text-xs font-medium flex items-center gap-0.5">
                  <span className="material-symbols-outlined" style={{ fontSize: 14 }}>add</span>
                  {t('rooms.empty')}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function BedLegend() {
  const { t } = useTranslation();
  const tones: BedTone[] = ['paid', 'due', 'overdue', 'guest', 'vacant'];
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-on-surface-variant">
      {tones.map((tone) => (
        <span key={tone} className="flex items-center gap-1.5">
          <span className={`w-2.5 h-2.5 rounded-full ${BED_TONES[tone].dot}`} />
          {t(`bedMap.${tone}`)}
        </span>
      ))}
    </div>
  );
}
