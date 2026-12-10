import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { SkeletonList } from '../../components/ui/Skeleton';
import { valueLabel } from '../../i18n/labels';
import AppLayout from '../../components/layout/AppLayout';
import { useAuth } from '../../contexts/AuthContext';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { toast } from '../../components/ui/toast';
import { deleteRoom, getAllRooms } from '../../lib/rooms';
import { getAllGuests } from '../../lib/guests';
import { getAllStudents } from '../../lib/tenants';
import { allBedsForRoom } from '../../utils/beds';
import { getDaysRemaining } from '../../utils/dates';
import { formatPKR, getInitials } from '../../utils/format';

export default function RoomDetailPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { hostel } = useAuth();
  const hostelId = hostel!.id;
  const qc = useQueryClient();
  const confirm = useConfirm();

  const roomsQ = useQuery({ queryKey: ['rooms', hostelId], queryFn: () => getAllRooms(hostelId) });
  const studentsQ = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) });
  const guestsQ = useQuery({ queryKey: ['guests', hostelId], queryFn: () => getAllGuests(hostelId) });

  const room = (roomsQ.data ?? []).find((r) => r.id === roomId);
  const occupants = (studentsQ.data ?? []).filter((s) => s.roomId === roomId && s.active);
  const guestOccupants = (guestsQ.data ?? []).filter((g) => g.roomId === roomId && g.active);

  const deleteMut = useMutation({
    mutationFn: () => deleteRoom(roomId!),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['rooms', hostelId] }); navigate('/rooms'); },
    meta: { successMessage: t('rooms.deleted') },
  });

  if (roomsQ.isLoading) {
    return (
      <AppLayout title={t('rooms.detail')}>
        <SkeletonList rows={3} />
      </AppLayout>
    );
  }

  if (!room) {
    return (
      <AppLayout title={t('rooms.detail')}>
        <div className="bg-surface-card rounded-xl p-lg text-center custom-shadow">
          <p className="text-body-sm text-on-surface-variant">{t('rooms.notFound')}</p>
          <button onClick={() => navigate('/rooms')} className="mt-3 px-5 py-2 bg-primary text-on-primary rounded-full text-body-sm font-semibold">{t('rooms.backToList')}</button>
        </div>
      </AppLayout>
    );
  }

  const totalOccupied = occupants.length + guestOccupants.length;
  const vacantBeds = room.beds - totalOccupied;

  const allBeds = allBedsForRoom(room.beds).map((label) => ({
    label,
    student: occupants.find((s) => s.bed === label) ?? null,
    guest: guestOccupants.find((g) => g.bed === label) ?? null,
  }));

  const handleDelete = async () => {
    if (totalOccupied > 0) {
      toast.error(t('rooms.stillOccupied', { room: room.name, count: totalOccupied }));
      return;
    }
    if (await confirm({ title: t('rooms.deleteTitle', { room: room.name }), message: t('rooms.cannotUndo'), danger: true })) deleteMut.mutate();
  };

  const goAddStudent = () => navigate('/students', { state: { openAddForRoom: room.id } });
  const goAddGuest = () => navigate('/guests', { state: { openAddForRoom: room.id } });

  return (
    <AppLayout title={t('rooms.detail')}>
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/rooms')} aria-label={t('common.back')} className="p-2 rounded-full hover:bg-surface-container">
          <span className="material-symbols-outlined rtl-flip">arrow_back</span>
        </button>
        <h1 className="font-headline-md text-headline-md flex-1">{t('rooms.detail')}</h1>
        <button onClick={() => navigate('/rooms')} className="p-2 rounded-full hover:bg-surface-container" title={t('rooms.editFromList')} aria-label={t('rooms.editFromList')}>
          <span className="material-symbols-outlined" style={{ fontSize: 20 }}>edit</span>
        </button>
        <button onClick={handleDelete} className="p-2 rounded-full hover:bg-surface-container" title={t('rooms.deleteRoom')} aria-label={t('rooms.deleteRoom')}>
          <span className="material-symbols-outlined text-error" style={{ fontSize: 20 }}>delete</span>
        </button>
      </div>

      {/* Room info */}
      <div className="bg-surface-card rounded-2xl p-md custom-shadow">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-headline-md text-headline-md">{room.name}</h2>
            <p className="text-body-sm text-on-surface-variant">{valueLabel('roomType', room.type)} · {t('rooms.floorN', { floor: room.floor })}</p>
          </div>
          <span className={`px-3 py-1.5 rounded-full text-xs font-bold ${vacantBeds > 0 ? 'bg-success-green/10 text-success-green' : 'bg-error-container text-on-error-container'}`}>
            {t('rooms.vacantCount', { count: vacantBeds })}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          <StatChip label={t('common.total')} value={room.beds} bg="rgb(var(--c-surface-container))" color="rgb(var(--c-primary))" />
          <StatChip label={t('nav.tenants')} value={occupants.length} bg="rgb(var(--c-tint-green))" color="rgb(var(--c-ink-green))" />
          <StatChip label={t('nav.guests')} value={guestOccupants.length} bg="rgb(var(--c-tint-cyan))" color="rgb(var(--c-accent-cyan))" />
          <StatChip label={t('rooms.empty')} value={vacantBeds} bg="rgb(var(--c-surface-container))" color="rgb(var(--c-primary))" />
        </div>
      </div>

      {/* Legend */}
      <div className="flex gap-4 px-1">
        <LegendDot color="rgb(var(--c-primary))" label={t('rooms.tenant')} />
        <LegendDot color="rgb(var(--c-accent-cyan))" label={t('rooms.guest')} />
        <LegendDot color="rgb(var(--c-surface-container))" label={t('rooms.empty')} outline />
      </div>

      {/* Bed layout */}
      <div>
        <h3 className="font-headline-sm text-headline-sm mb-3">{t('rooms.bedLayout')}</h3>
        <div className="grid grid-cols-3 gap-2">
          {allBeds.map((b) => {
            const isEmpty = !b.student && !b.guest;
            const daysLeft = b.guest ? getDaysRemaining(b.guest.checkOutDate) : null;
            return (
              <button
                key={b.label}
                onClick={() => {
                  if (b.student) navigate('/students');
                  else if (b.guest) navigate('/guests');
                  else goAddStudent();
                }}
                className="rounded-xl p-3 flex flex-col items-center text-center"
                style={{ backgroundColor: b.guest ? 'rgb(var(--c-accent-cyan))' : b.student ? 'rgb(var(--c-primary))' : 'rgb(var(--c-surface-container))' }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: 20, color: isEmpty ? 'rgb(var(--c-muted))' : 'rgb(var(--c-on-primary))' }}>bed</span>
                <span className="text-xs font-bold mt-1" style={{ color: isEmpty ? 'rgb(var(--c-muted))' : 'rgb(var(--c-on-primary))' }}>{b.label}</span>
                <span className="text-[10px] mt-0.5 truncate w-full" style={{ color: isEmpty ? 'rgb(var(--c-muted))' : 'rgb(var(--c-on-primary) / 0.85)' }}>
                  {b.student ? b.student.name.split(' ')[0] : b.guest ? b.guest.name.split(' ')[0] : t('rooms.empty')}
                </span>
                {b.guest && daysLeft !== null && (
                  <span className="mt-1 px-1.5 py-0.5 rounded bg-on-primary/20 text-[8px] font-bold text-on-primary">
                    {daysLeft < 0 ? t('guests.overdueShort') : daysLeft === 0 ? t('guests.lastDay') : t('guests.daysLeftShort', { count: daysLeft })}
                  </span>
                )}
                {isEmpty && <span className="text-[9px] text-outline-variant mt-1">{t('rooms.tapToAdd')}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Students */}
      <div>
        <h3 className="font-headline-sm text-headline-sm mb-3">{t('nav.tenants')}</h3>
        {occupants.length === 0 ? (
          <p className="text-body-sm text-on-surface-variant">{t('rooms.noTenants')}</p>
        ) : (
          <div className="space-y-2">
            {occupants.map((s) => (
              <button key={s.id} onClick={() => navigate(`/students/${s.id}`)} className="w-full bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3 text-start">
                <div className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center font-bold text-sm shrink-0">{getInitials(s.name)}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-body-sm font-bold truncate">{s.name}</p>
                  <p className="text-xs text-on-surface-variant">{s.bed} · {t('tenants.perMonth', { amount: formatPKR(s.rent) })}</p>
                </div>
                <span className="material-symbols-outlined text-outline-variant rtl-flip" style={{ fontSize: 18 }}>chevron_right</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Guests */}
      {guestOccupants.length > 0 && (
        <div>
          <h3 className="font-headline-sm text-headline-sm mb-3">{t('nav.guests')}</h3>
          <div className="space-y-2">
            {guestOccupants.map((g) => {
              const daysLeft = getDaysRemaining(g.checkOutDate);
              const overdue = daysLeft < 0;
              return (
                <button key={g.id} onClick={() => navigate(`/guests/${g.id}`)} className="w-full bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3 text-start">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm text-on-primary shrink-0" style={{ backgroundColor: 'rgb(var(--c-accent-cyan))' }}>{getInitials(g.name)}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-body-sm font-bold truncate">{g.name}</p>
                    <p className="text-xs text-on-surface-variant">{g.bed} · {t('finance.dayStay', { count: g.days })}</p>
                  </div>
                  <div className="text-end shrink-0">
                    <p className="text-body-sm font-bold">{formatPKR(g.totalAmount)}</p>
                    <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[9px] font-bold ${overdue ? 'bg-error-container text-on-error-container' : 'bg-tint-cyan text-accent-cyan'}`}>
                      {overdue ? t('guests.daysOverdueShort', { count: Math.abs(daysLeft) }) : daysLeft === 0 ? t('guests.lastDay') : t('guests.daysLeftShort', { count: daysLeft })}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-3">
        <button onClick={goAddStudent} className="flex-1 py-3.5 bg-primary text-on-primary rounded-2xl font-label-md text-label-md flex items-center justify-center gap-2">
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>person_add</span>
          {t('dashboard.addTenant')}
        </button>
        <button onClick={goAddGuest} className="flex-1 py-3.5 rounded-2xl font-label-md text-label-md flex items-center justify-center gap-2 text-on-primary" style={{ backgroundColor: 'rgb(var(--c-accent-cyan))' }}>
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
          {t('guests.add')}
        </button>
      </div>
    </AppLayout>
  );
}

function StatChip({ label, value, bg, color }: { label: string; value: number; bg: string; color: string }) {
  return (
    <div className="rounded-lg p-2 text-center" style={{ backgroundColor: bg }}>
      <p className="text-[10px] font-semibold tracking-wide mb-0.5" style={{ color }}>{label}</p>
      <p className="text-base font-bold" style={{ color }}>{value}</p>
    </div>
  );
}

function LegendDot({ color, label, outline }: { color: string; label: string; outline?: boolean }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="w-3 h-3 rounded" style={{ backgroundColor: color, border: outline ? '1px solid rgb(var(--c-outline-variant))' : 'none' }} />
      <span className="text-xs text-on-surface-variant">{label}</span>
    </div>
  );
}
