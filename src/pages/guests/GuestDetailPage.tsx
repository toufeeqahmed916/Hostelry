import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { SkeletonList } from '../../components/ui/Skeleton';
import AppLayout from '../../components/layout/AppLayout';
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
        <div className="bg-surface-card rounded-xl p-lg text-center custom-shadow">
          <p className="text-body-sm text-on-surface-variant">{t('guests.notFound')}</p>
          <button onClick={() => navigate('/guests')} className="mt-3 px-5 py-2 bg-primary text-on-primary rounded-full text-body-sm font-semibold">{t('guests.backToList')}</button>
        </div>
      </AppLayout>
    );
  }

  const daysLeft = getDaysRemaining(guest.checkOutDate);
  const overdue = guest.active && daysLeft < 0;
  const bannerBg = overdue ? 'rgb(var(--c-tint-red))' : daysLeft <= 1 ? 'rgb(var(--c-tint-amber))' : 'rgb(var(--c-tint-green))';
  const bannerColor = overdue ? 'rgb(var(--c-ink-red))' : daysLeft <= 1 ? 'rgb(var(--c-ink-amber))' : 'rgb(var(--c-ink-green))';
  const bannerIcon = overdue ? 'error' : 'schedule';
  const bannerIconColor = overdue ? 'rgb(var(--c-accent-red))' : daysLeft <= 1 ? 'rgb(var(--c-accent-amber))' : 'rgb(var(--c-accent-green))';

  return (
    <AppLayout title={t('guests.profile')}>
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/guests')} aria-label={t('common.back')} className="p-2 rounded-full hover:bg-surface-container">
          <span className="material-symbols-outlined rtl-flip">arrow_back</span>
        </button>
        <h1 className="font-headline-md text-headline-md">{t('guests.profile')}</h1>
      </div>

      {/* Profile card */}
      <div className="bg-surface-card rounded-2xl p-lg custom-shadow flex flex-col items-center text-center">
        <div className="rounded-full flex items-center justify-center text-on-primary text-2xl font-bold mb-3" style={{ backgroundColor: 'rgb(var(--c-accent-blue))', width: 72, height: 72 }}>
          {getInitials(guest.name)}
        </div>
        <p className="font-headline-sm text-headline-sm">{guest.name}</p>
        <span className="mt-2 px-3 py-1 bg-surface-container rounded-full text-xs font-semibold text-on-surface-variant">
          {[guest.roomName, guest.bed].filter(Boolean).join(' · ')}
        </span>
        {guest.phone && <p className="text-xs text-on-surface-variant mt-2">{formatPhone(guest.phone)}</p>}
      </div>

      {/* Status banner */}
      {guest.active && (
        <div className="rounded-2xl p-md flex items-center gap-3" style={{ backgroundColor: bannerBg }}>
          <span className="material-symbols-outlined" style={{ color: bannerIconColor, fontSize: 24 }}>{bannerIcon}</span>
          <div>
            <p className="text-body-sm font-bold" style={{ color: bannerColor }}>
              {overdue ? t('guests.overdueBy', { count: Math.abs(daysLeft) }) : daysLeft === 0 ? t('guests.lastDayOfStay') : t('guests.daysRemaining', { count: daysLeft })}
            </p>
            <p className="text-xs text-on-surface-variant mt-0.5">{t('guests.checkoutDate', { date: formatDate(guest.checkOutDate) })}</p>
          </div>
        </div>
      )}

      {/* Stay details */}
      <div className="bg-primary text-on-primary rounded-2xl p-md custom-shadow">
        <p className="text-xs opacity-60 tracking-wide mb-3">{t('guests.stayDetails')}</p>
        <div className="flex justify-between mb-3.5">
          <div>
            <p className="text-xs opacity-60 mb-0.5">{t('guests.checkIn')}</p>
            <p className="text-body-sm font-bold">{formatDate(guest.checkInDate)}</p>
          </div>
          <div>
            <p className="text-xs opacity-60 mb-0.5">{t('guests.checkOut')}</p>
            <p className="text-body-sm font-bold">{formatDate(guest.checkOutDate)}</p>
          </div>
          <div>
            <p className="text-xs opacity-60 mb-0.5">{t('guests.daysLabel')}</p>
            <p className="text-body-sm font-bold">{guest.days}</p>
          </div>
        </div>
        <div className="h-px bg-on-primary/10 mb-3.5" />
        <div className="flex justify-between items-end">
          <div>
            <p className="text-xs opacity-60 mb-0.5">{t('guests.rateTimesDays')}</p>
            <p className="text-xs opacity-70">{formatPKR(guest.dailyRate)} × {guest.days}</p>
          </div>
          <div className="text-end">
            <p className="text-xs opacity-60 mb-0.5">{t('guests.totalPaid')}</p>
            <p className="text-headline-sm font-extrabold text-success-green">{formatPKR(guest.totalAmount)}</p>
          </div>
        </div>
      </div>

      {/* Actions */}
      {guest.active && (
        <div className="flex gap-3">
          <button onClick={handleWhatsApp} className="flex-1 py-3.5 bg-surface-card border border-border-subtle rounded-2xl font-label-md text-label-md flex items-center justify-center gap-2">
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>chat</span>
            {t('common.whatsapp')}
          </button>
          <button onClick={handleCheckout} disabled={checkoutMut.isPending} className="flex-1 py-3.5 bg-primary text-on-primary rounded-2xl font-label-md text-label-md flex items-center justify-center gap-2">
            <span className="material-symbols-outlined rtl-flip" style={{ fontSize: 16 }}>logout</span>
            {t('guests.checkoutNow')}
          </button>
        </div>
      )}

      {guest.notes && (
        <div className="bg-surface-card rounded-xl p-md custom-shadow">
          <p className="text-xs text-on-surface-variant mb-1">{t('common.notes')}</p>
          <p className="text-body-sm">{guest.notes}</p>
        </div>
      )}

      {/* Danger zone */}
      <button onClick={handleDelete} className="w-full py-3.5 bg-error-container text-on-error-container rounded-2xl font-label-md text-label-md flex items-center justify-center gap-2">
        <span className="material-symbols-outlined" style={{ fontSize: 16 }}>delete</span>
        {t('guests.deleteTitle')}
      </button>
    </AppLayout>
  );
}
