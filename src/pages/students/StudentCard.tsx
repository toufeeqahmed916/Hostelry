import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import PartialPaymentModal from '../../components/PartialPaymentModal';
import { formatDate, formatPKR } from '../../utils/format';
import StudentStatusBadge from './StudentStatusBadge';
import type { StudentRowProps } from './StudentTableRow';
import { useStudentPaymentInfo } from './useStudentPaymentInfo';

// Phone-sized card for one tenant.
export default function StudentCard({ student, hostelId, month, year, onView, onEdit, onDeactivate, onReactivate }: StudentRowProps) {
  const { t } = useTranslation();
  const [payModalOpen, setPayModalOpen] = useState(false);
  const { payment, payMut, isPartiallyPaid, reminderLink, status } = useStudentPaymentInfo(student, hostelId, month, year);

  return (
    <div className="bg-surface-card rounded-xl p-md custom-shadow flex flex-col sm:flex-row sm:items-center gap-3">
      <button onClick={onView} className="flex items-center gap-3 flex-1 min-w-0 text-start">
        <div className="w-10 h-10 rounded-full bg-on-surface text-surface flex items-center justify-center font-semibold flex-shrink-0">
          {student.name[0]?.toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-body-lg text-body-lg truncate">{student.name}</p>
          <p className="text-xs text-on-surface-variant">
            {student.roomName ?? t('tenants.noRoom')} · {student.bed} · {t('tenants.perMonth', { amount: formatPKR(student.rent) })} · {t('tenants.joinedOn', { date: formatDate(student.joinDate) })}
          </p>
          {isPartiallyPaid && payment && (
            <p className="text-xs text-pending-amber font-medium mt-0.5">
              {t('tenants.partialLine', { paid: formatPKR(payment.paidAmount), total: formatPKR(payment.amount), left: formatPKR(payment.amount - payment.paidAmount) })}
              {payment.promiseDate ? ` · ${t('tenants.promised', { date: formatDate(payment.promiseDate) })}` : ''}
            </p>
          )}
        </div>
      </button>
      <div className="flex items-center gap-2 flex-wrap">
        <StudentStatusBadge status={status} student={student} variant="long" />
        {student.active && payment && !payment.paid && (
          <>
            <button onClick={() => setPayModalOpen(true)} className="px-3 py-1.5 rounded-full bg-primary text-on-primary text-xs font-semibold">
              {isPartiallyPaid ? t('finance.collectRest') : t('finance.markPaid')}
            </button>
            {reminderLink && (
              <a href={reminderLink} target="_blank" rel="noreferrer" aria-label={t('finance.sendReminder')} className="p-1.5 rounded-full bg-success-green/10 hover:bg-success-green/20">
                <span className="material-symbols-outlined text-success-green" style={{ fontSize: 18 }}>chat</span>
              </a>
            )}
          </>
        )}
        <button onClick={onEdit} aria-label={t('common.edit')} className="p-1.5 rounded-full hover:bg-surface-container">
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>edit</span>
        </button>
        {student.active ? (
          <button onClick={onDeactivate} className="p-1.5 rounded-full hover:bg-surface-container" aria-label={t('tenants.markLeft')}>
            <span className="material-symbols-outlined rtl-flip" style={{ fontSize: 18 }}>logout</span>
          </button>
        ) : (
          <button onClick={onReactivate} className="p-1.5 rounded-full hover:bg-surface-container" aria-label={t('tenants.reactivate')}>
            <span className="material-symbols-outlined rtl-flip" style={{ fontSize: 18 }}>login</span>
          </button>
        )}
      </div>

      {payment && (
        <PartialPaymentModal
          open={payModalOpen}
          onClose={() => setPayModalOpen(false)}
          studentName={student.name}
          amount={payment.amount - payment.paidAmount}
          carriedAmount={payment.carriedAmount}
          submitting={payMut.isPending}
          onSubmit={(collected, promiseDate) =>
            payMut.mutate({ collected: payment.paidAmount + collected, promiseDate }, { onSuccess: () => setPayModalOpen(false) })
          }
        />
      )}
    </div>
  );
}
