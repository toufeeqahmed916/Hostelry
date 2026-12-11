import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { SkeletonList } from '../../components/ui/Skeleton';
import AppLayout from '../../components/layout/AppLayout';
import { BackRow, HeroCard } from '../../components/ui/kit';
import { useAuth } from '../../contexts/AuthContext';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { toast } from '../../components/ui/toast';
import { formatPhone } from '../../domain/validation';
import { checkOutGuest, deleteGuest, getAllGuests } from '../../lib/guests';
import { formatPKR, formatDate, getInitials } from '../../utils/format';
import { getDaysRemaining } from '../../utils/dates';
import { buildWhatsAppLink, guestStayMessage } from '../../utils/whatsapp';

export default function GuestDetailPage() {
  const { guestId } = useParams<{ guestId: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { hostel } = useAuth();
  const hostelId = hostel!.id;
  const qc = useQueryClient();
  const confirm = useConfirm();

  const guestsQ = useQuery({ queryKey: ['guests', hostelId], queryFn: () => getAllGuests(hostelId) });
  const guest = (guestsQ.data ?? []).find((g) => g.id === guestId);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['guests', hostelId] });
    qc.invalidateQueries({ queryKey: ['rooms', hostelId] });
  };
  const checkoutMut = useMutation({
    mutationFn: () => checkOutGuest(guestId!),
    onSuccess: () => { invalidate(); navigate('/guests'); },
    meta: { successMessage: t('guests.checkedOutToast') },
  });
  const deleteMut = useMutation({
    mutationFn: () => deleteGuest(guestId!),
    onSuccess: () => { invalidate(); navigate('/guests'); },
    meta: { successMessage: t('guests.deleted') },
  });

  const handleCheckout = async () => {
    if (await confirm({ title: t('guests.checkoutTitle', { name: guest?.name ?? '' }), message: t('guests.checkoutMessage'), confirmLabel: t('guests.checkout') })) checkoutMut.mutate();
  };
  const handleDelete = async () => {
    if (await confirm({ title: t('guests.deleteTitle'), message: t('guests.deleteMessage'), danger: true })) deleteMut.mutate();
  };
  const handleWhatsApp = () => {
    if (!guest) return;
    const link = buildWhatsAppLink(guest.phone, guestStayMessage(guest.name, guest.totalAmount, guest.days));
    if (!link) { toast.info(t('guests.noPhone')); return; }
    window.open(link, '_blank');
  };

  if (guestsQ.isLoading) {
    return (
      <AppLayout title={t('guests.profile')}>
        <SkeletonList rows={3} />
      </AppLayout>
    );
  }

  if (!guest) {
    return (
      <AppLayout title={t('guests.profile')}>
        <div className="bg-surface-card rounded-3xl p-lg text-center custom-shadow">
          <p className="text-body-sm text-on-surface-variant">{t('guests.notFound')}</p>
          <button onClick={() => navigate('/guests')} className="mt-3 px-5 py-2 bg-primary text-on-primary rounded-full text-body-sm font-semibold">{t('guests.backToList')}</button>
        </div>
      </AppLayout>
    );
  }

  const daysLeft = getDaysRemaining(guest.checkOutDate);
  const overdue = guest.active && daysLeft < 0;
  const statusText = overdue ? t('guests.overdueBy', { count: Math.abs(daysLeft) }) : daysLeft === 0 ? t('guests.lastDayOfStay') : t('guests.daysRemaining', { count: daysLeft });
  const total = Math.max(1, guest.days);
  const usedPct = Math.min(100, Math.max(0, Math.round(((total - Math.max(0, daysLeft)) / total) * 100)));
  const circle = 'flex flex-col items-center gap-1 text-[11px] font-semibold';
  const dot = 'w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center active:scale-95 transition-transform';

  return (
    <AppLayout title={t('guests.profile')}>
      <div className="max-w-2xl mx-auto w-full space-y-lg">
        <HeroCard tone="from-sky-600 to-blue-800">
          <BackRow onBack={() => navigate('/guests')} label={t('common.back')}>
            <span className={`px-3 py-1 rounded-full text-[11px] font-bold ${!guest.active ? 'bg-white/15' : overdue ? 'bg-error' : 'bg-success-green'}`}>
              {guest.active ? t('guests.stayingNow') : t('finance.checkedOut')}
            </span>
          </BackRow>
          <div className="flex items-center gap-4 mt-3">
            <span className="w-20 h-20 rounded-3xl bg-white text-blue-700 flex items-center justify-center text-2xl font-bold shrink-0">{getInitials(guest.name)}</span>
            <div className="min-w-0">
              <h1 className="font-headline-sm text-headline-sm truncate">{guest.name}</h1>
              <p className="text-xs opacity-80 truncate">{[guest.roomName, guest.bed].filter(Boolean).join(' · ')}</p>
              {guest.phone && <p className="text-xs opacity-80" dir="ltr">{formatPhone(guest.phone)}</p>}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 mt-4">
            {guest.phone ? (
              <a href={`tel:${guest.phone}`} className={circle}><span className={dot}><span className="material-symbols-outlined">call</span></span>{t('common.call')}</a>
            ) : <span className={`${circle} opacity-40`}><span className={dot}><span className="material-symbols-outlined">call</span></span>{t('common.call')}</span>}
            <button onClick={handleWhatsApp} className={circle}><span className={`${dot} !bg-success-green`}><span className="material-symbols-outlined">chat</span></span>{t('common.whatsapp')}</button>
            <button onClick={handleDelete} className={circle}><span className={dot}><span className="material-symbols-outlined">delete</span></span>{t('common.delete')}</button>
          </div>
        </HeroCard>

        {/* Stay: dates, a bar for how much of the stay is used, and the total */}
        <section className="bg-surface-card rounded-3xl p-md custom-shadow">
          {guest.active && (
            <div className={`rounded-2xl px-3 py-2.5 mb-3 flex items-center gap-2 ${overdue ? 'bg-error/10 text-error' : daysLeft <= 1 ? 'bg-pending-amber/10 text-pending-amber' : 'bg-success-green/10 text-success-green'}`}>
              <span className="material-symbols-outlined" style={{ fontSize: 20 }}>{overdue ? 'error' : 'schedule'}</span>
              <span className="text-body-sm font-bold">{statusText}</span>
            </div>
          )}
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              [t('guests.checkIn'), formatDate(guest.checkInDate)],
              [t('guests.checkOut'), formatDate(guest.checkOutDate)],
              [t('guests.daysLabel'), String(guest.days)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-surface-container-low py-2.5 px-1">
                <p className="text-[11px] text-on-surface-variant">{label}</p>
                <p className="text-body-sm font-bold truncate">{value}</p>
              </div>
            ))}
          </div>
          {guest.active && (
            <div className="h-2 rounded-full bg-surface-container mt-3 overflow-hidden">
              <div className={`h-full rounded-full ${overdue ? 'bg-error' : 'bg-accent-blue'}`} style={{ width: `${usedPct}%` }} />
            </div>
          )}
          <div className="flex items-end justify-between mt-3">
            <div>
              <p className="text-[11px] text-on-surface-variant">{t('guests.rateTimesDays')}</p>
              <p className="text-body-sm">{formatPKR(guest.dailyRate)} × {guest.days}</p>
            </div>
            <div className="text-end">
              <p className="text-[11px] text-on-surface-variant">{t('guests.totalPaid')}</p>
              <p className="font-currency-display text-[24px] leading-tight text-success-green">{formatPKR(guest.totalAmount)}</p>
            </div>
          </div>
          {guest.active && (
            <button onClick={handleCheckout} disabled={checkoutMut.isPending} className="w-full mt-3 py-3 bg-primary text-on-primary rounded-full font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60">
              <span className="material-symbols-outlined rtl-flip" style={{ fontSize: 18 }}>logout</span>
              {t('guests.checkoutNow')}
            </button>
          )}
        </section>

        {guest.notes && (
          <section className="bg-surface-card rounded-3xl p-md custom-shadow">
            <p className="text-xs text-on-surface-variant mb-1">{t('common.notes')}</p>
            <p className="text-body-sm">{guest.notes}</p>
          </section>
        )}
      </div>
    </AppLayout>
  );
}
