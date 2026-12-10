import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { SkeletonList } from '../../components/ui/Skeleton';
import Ring from '../../components/ui/Ring';
import { valueLabel } from '../../i18n/labels';
import AppLayout from '../../components/layout/AppLayout';
import { useAuth } from '../../contexts/AuthContext';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { toast } from '../../components/ui/toast';
import { deleteRoom, getAllRooms } from '../../lib/rooms';
import { getAllGuests } from '../../lib/guests';
import { getAllStudents } from '../../lib/tenants';
import { getAllPayments } from '../../lib/payments';
import { rentStatus } from '../../domain/collection';
import { occupantsForRoom } from '../../utils/beds';
import { getDaysRemaining } from '../../utils/dates';
import { formatPKR, getInitials } from '../../utils/format';
import { BED_TONES, BedGrid, BedLegend } from './RoomCard';

// One room: header card with how full it is, the bed map, and who lives here.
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
  const paymentsQ = useQuery({ queryKey: ['payments-all', hostelId], queryFn: () => getAllPayments(hostelId) });
  const students = studentsQ.data ?? [];

  const room = (roomsQ.data ?? []).find((r) => r.id === roomId);
  const tenants = students.filter((s) => s.roomId === roomId && s.active);
  const guests = (guestsQ.data ?? []).filter((g) => g.roomId === roomId && g.active);
  const occupants = occupantsForRoom(roomId ?? '', students, guestsQ.data ?? []);
  const statusOf = useMemo(() => {
    const payments = paymentsQ.data ?? [];
    const byId = new Map(students.map((s) => [s.id, s]));
    return (id: string) => {
      const s = byId.get(id);
      return s ? rentStatus(s, payments) : 'paid';
    };
  }, [students, paymentsQ.data]);

  const deleteMut = useMutation({
    mutationFn: () => deleteRoom(roomId!),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['rooms', hostelId] }); navigate('/rooms'); },
    meta: { successMessage: t('rooms.deleted') },
  });

  if (roomsQ.isLoading) {
    return <AppLayout title={t('rooms.detail')}><SkeletonList rows={3} /></AppLayout>;
  }
  if (!room) {
    return (
      <AppLayout title={t('rooms.detail')}>
        <div className="bg-surface-card rounded-3xl p-lg text-center custom-shadow">
          <p className="text-body-sm text-on-surface-variant">{t('rooms.notFound')}</p>
          <button onClick={() => navigate('/rooms')} className="mt-3 px-5 py-2 bg-primary text-on-primary rounded-full text-body-sm font-semibold">{t('rooms.backToList')}</button>
        </div>
      </AppLayout>
    );
  }

  const used = occupants.length;
  const vacant = room.beds - used;
  const pct = room.beds ? Math.round((used / room.beds) * 100) : 0;
  const rentTotal = tenants.reduce((s, x) => s + x.rent, 0);

  const handleDelete = async () => {
    if (used > 0) {
      toast.error(t('rooms.stillOccupied', { room: room.name, count: used }));
      return;
    }
    if (await confirm({ title: t('rooms.deleteTitle', { room: room.name }), message: t('rooms.cannotUndo'), danger: true })) deleteMut.mutate();
  };

  const roundBtn = 'w-10 h-10 rounded-full bg-white/15 flex items-center justify-center';

  return (
    <AppLayout title={t('rooms.detail')}>
      <div className="max-w-2xl mx-auto w-full space-y-lg">
        <section className="rounded-3xl bg-gradient-to-br from-sky-600 to-blue-800 text-white p-md md:p-lg custom-shadow-lg relative overflow-hidden">
          <div className="absolute -top-20 -end-20 w-56 h-56 rounded-full bg-white/5" aria-hidden />
          <div className="flex items-center gap-2 relative">
            <button onClick={() => navigate('/rooms')} aria-label={t('common.back')} className={roundBtn}>
              <span className="material-symbols-outlined rtl-flip" style={{ fontSize: 20 }}>arrow_back</span>
            </button>
            <span className="flex-1" />
            <button onClick={() => navigate('/rooms', { state: { openEditFor: room.id } })} aria-label={t('common.edit')} className={roundBtn}>
              <span className="material-symbols-outlined" style={{ fontSize: 20 }}>edit</span>
            </button>
            <button onClick={handleDelete} aria-label={t('rooms.deleteRoom')} className={roundBtn}>
              <span className="material-symbols-outlined" style={{ fontSize: 20 }}>delete</span>
            </button>
          </div>
          <div className="flex items-center gap-4 mt-3 relative">
            <Ring pct={pct} size={76} stroke={8}>
              <span className="font-bold text-body-md leading-none">{used}/{room.beds}</span>
              <span className="text-[9px] opacity-80 mt-0.5">{t('rooms.beds')}</span>
            </Ring>
            <div className="min-w-0">
              <h1 className="font-headline-sm text-headline-sm truncate">{room.name}</h1>
              <p className="text-xs opacity-80">{valueLabel('roomType', room.type)} · {t('rooms.floorN', { floor: room.floor })}</p>
              <span className="inline-block mt-1.5 px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-bold">
                {vacant > 0 ? t('rooms.vacantCount', { count: vacant }) : t('rooms.full')}
              </span>
            </div>
          </div>
          {rentTotal > 0 && <p className="text-xs opacity-80 mt-3 relative">{t('rooms.rentFromRoom', { amount: formatPKR(rentTotal) })}</p>}
        </section>

        <section className="bg-surface-card rounded-3xl p-md custom-shadow space-y-3">
          <h3 className="font-headline-sm text-headline-sm">{t('rooms.bedLayout')}</h3>
          <BedLegend />
          <BedGrid room={room} occupants={occupants} statusOf={statusOf} big />
        </section>

        <section className="bg-surface-card rounded-3xl custom-shadow overflow-hidden">
          <h3 className="font-headline-sm text-headline-sm px-md pt-md pb-1">{t('rooms.whoLivesHere')}</h3>
          {tenants.length === 0 && guests.length === 0 && <p className="text-body-sm text-on-surface-variant px-md pb-md">{t('rooms.noTenants')}</p>}
          <div className="divide-y divide-border-subtle">
            {tenants.map((s) => (
              <button key={s.id} onClick={() => navigate(`/students/${s.id}`)} className="w-full flex items-center gap-3 px-md py-3 text-start hover:bg-surface-container-low">
                <span className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${BED_TONES[statusOf(s.id)].tile}`}>{getInitials(s.name)}</span>
                <span className="flex-1 min-w-0">
                  <span className="block text-body-sm font-bold truncate">{s.name}</span>
                  <span className="block text-xs text-on-surface-variant truncate">{s.bed} · {t('tenants.perMonth', { amount: formatPKR(s.rent) })}</span>
                </span>
                <span className="text-[11px] font-semibold text-on-surface-variant">{t(`bedMap.${statusOf(s.id)}`)}</span>
                <span className="material-symbols-outlined text-outline-variant rtl-flip" style={{ fontSize: 18 }}>chevron_right</span>
              </button>
            ))}
            {guests.map((g) => {
              const daysLeft = getDaysRemaining(g.checkOutDate);
              return (
                <button key={g.id} onClick={() => navigate(`/guests/${g.id}`)} className="w-full flex items-center gap-3 px-md py-3 text-start hover:bg-surface-container-low">
                  <span className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${BED_TONES.guest.tile}`}>{getInitials(g.name)}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-body-sm font-bold truncate">{g.name}</span>
                    <span className="block text-xs text-on-surface-variant truncate">{g.bed} · {t('finance.dayStay', { count: g.days })}</span>
                  </span>
                  <span className={`text-[11px] font-semibold ${daysLeft < 0 ? 'text-error' : 'text-accent-blue'}`}>
                    {daysLeft < 0 ? t('guests.daysOverdueShort', { count: Math.abs(daysLeft) }) : daysLeft === 0 ? t('guests.lastDay') : t('guests.daysLeftShort', { count: daysLeft })}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {vacant > 0 && (
          <div className="grid grid-cols-2 gap-3">
            <button onClick={() => navigate('/students', { state: { openAddForRoom: room.id } })} className="py-3.5 bg-primary text-on-primary rounded-full font-bold text-body-sm flex items-center justify-center gap-2">
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>person_add</span>
              {t('dashboard.addTenant')}
            </button>
            <button onClick={() => navigate('/guests', { state: { openAddForRoom: room.id } })} className="py-3.5 bg-tint-blue text-accent-blue rounded-full font-bold text-body-sm flex items-center justify-center gap-2">
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
              {t('guests.add')}
            </button>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
