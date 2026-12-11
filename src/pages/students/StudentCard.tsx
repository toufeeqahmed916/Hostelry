import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import PartialPaymentModal from '../../components/PartialPaymentModal';
import { formatPKR } from '../../utils/format';
import StudentStatusBadge from './StudentStatusBadge';
import { TenantAvatar } from './profile/TenantProfileCard';
import type { StudentRowProps } from './StudentTableRow';
import { useStudentPaymentInfo } from './useStudentPaymentInfo';
import { bedShort } from '../../utils/beds';

const RAIL = { paid: 'bg-success-green', partial: 'bg-pending-amber', overdue: 'bg-error', unpaid: 'bg-pending-amber', upcoming: 'bg-outline-variant', inactive: 'bg-outline-variant' } as const;

// Phone-sized card for one tenant: tap to open the profile. Edit and
// "mark as left" live on the profile, so the card stays short.
export default function StudentCard({ student, hostelId, month, year, onView, onReactivate }: StudentRowProps) {
  const { t } = useTranslation();
  const [payModalOpen, setPayModalOpen] = useState(false);
  const { payment, payMut, isPartiallyPaid, reminderLink, status } = useStudentPaymentInfo(student, hostelId, month, year);
  const canCollect = student.active && payment && !payment.paid;

  return (
    <div className={`relative bg-surface-card rounded-2xl custom-shadow overflow-hidden ${student.active ? '' : 'opacity-70'}`}>
      <span className={`absolute inset-y-3 start-0 w-1 rounded-e-full ${RAIL[status]}`} aria-hidden />
      <div className="flex items-center gap-3 p-3 ps-4">
        <button onClick={onView} className="flex items-center gap-3 flex-1 min-w-0 text-start">
          <TenantAvatar student={student} size="w-12 h-12 text-lg" />
          <span className="flex-1 min-w-0">
            <span className="flex items-center gap-2">
              <span className="font-bold text-body-md truncate">{student.name}</span>
            </span>
            <span className="block text-xs text-on-surface-variant truncate">
              {[student.roomName ?? t('tenants.noRoom'), student.bed && t('tenants.bedLabel', { bed: bedShort(student.bed) })].filter(Boolean).join(' · ')}
            </span>
            <span className="block text-xs font-semibold mt-0.5 truncate">
              {isPartiallyPaid && payment
                ? <span className="text-pending-amber">{t('tenants.leftToPay', { amount: formatPKR(payment.amount - payment.paidAmount) })}</span>
                : t('tenants.perMonth', { amount: formatPKR(student.rent) })}
            </span>
          </span>
        </button>

        <div className="flex flex-col items-end gap-2 shrink-0">
          <StudentStatusBadge status={status} student={student} />
          {canCollect ? (
            <div className="flex items-center gap-1.5">
              {reminderLink && (
                <a href={reminderLink} target="_blank" rel="noreferrer" aria-label={t('finance.sendReminder')} className="w-8 h-8 rounded-full bg-success-green/10 text-success-green flex items-center justify-center">
                  <span className="material-symbols-outlined" style={{ fontSize: 17 }}>chat</span>
                </a>
              )}
              <button onClick={() => setPayModalOpen(true)} className="h-8 px-3 rounded-full bg-primary text-on-primary text-xs font-bold active:scale-95 transition-transform">
                {isPartiallyPaid ? t('finance.collectRest') : t('tenants.collect')}
              </button>
            </div>
          ) : !student.active ? (
            <button onClick={onReactivate} className="h-8 px-3 rounded-full bg-surface-container text-xs font-bold">{t('tenants.reactivate')}</button>
          ) : null}
        </div>
      </div>

      {payment && (
        <PartialPaymentModal
          open={payModalOpen}
          onClose={() => setPayModalOpen(false)}
          studentName={student.name}
          amount={payment.amount - payment.paidAmount}
          carriedAmount={payment.carriedAmount}
          submitting={payMut.isPending}
          onSubmit={(v) =>
            payMut.mutate({ ...v, collected: payment.paidAmount + v.collected }, { onSuccess: () => setPayModalOpen(false) })
          }
        />
      )}
    </div>
  );
}
