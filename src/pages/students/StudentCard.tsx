import { useState } from 'react';
import PartialPaymentModal from '../../components/PartialPaymentModal';
import { formatDate, formatPKR } from '../../utils/format';
import StudentStatusBadge from './StudentStatusBadge';
import type { StudentRowProps } from './StudentTableRow';
import { useStudentPaymentInfo } from './useStudentPaymentInfo';

// Phone-sized card for one tenant.
export default function StudentCard({ student, hostelId, month, year, onView, onEdit, onDeactivate, onReactivate }: StudentRowProps) {
  const [payModalOpen, setPayModalOpen] = useState(false);
  const { payment, payMut, isPartiallyPaid, reminderLink, status } = useStudentPaymentInfo(student, hostelId, month, year);

  return (
    <div className="bg-surface-card rounded-xl p-md custom-shadow flex flex-col sm:flex-row sm:items-center gap-3">
      <button onClick={onView} className="flex items-center gap-3 flex-1 min-w-0 text-left">
        <div className="w-10 h-10 rounded-full bg-on-surface text-surface flex items-center justify-center font-semibold flex-shrink-0">
          {student.name[0]?.toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-body-lg text-body-lg truncate">{student.name}</p>
          <p className="text-xs text-on-surface-variant">
            {student.roomName ?? 'No room'} · {student.bed} · {formatPKR(student.rent)}/mo · joined {formatDate(student.joinDate)}
          </p>
          {isPartiallyPaid && payment && (
            <p className="text-xs text-pending-amber font-medium mt-0.5">
              {formatPKR(payment.paidAmount)} paid of {formatPKR(payment.amount)} — {formatPKR(payment.amount - payment.paidAmount)} remaining
              {payment.promiseDate ? ` · promised ${formatDate(payment.promiseDate)}` : ''}
            </p>
          )}
        </div>
      </button>
      <div className="flex items-center gap-2 flex-wrap">
        <StudentStatusBadge status={status} student={student} variant="long" />
        {student.active && payment && !payment.paid && (
          <>
            <button onClick={() => setPayModalOpen(true)} className="px-3 py-1.5 rounded-full bg-primary text-on-primary text-xs font-semibold">
              {isPartiallyPaid ? 'Collect rest' : 'Mark paid'}
            </button>
            {reminderLink && (
              <a href={reminderLink} target="_blank" rel="noreferrer" aria-label="Send WhatsApp reminder" className="p-1.5 rounded-full bg-success-green/10 hover:bg-success-green/20">
                <span className="material-symbols-outlined text-success-green" style={{ fontSize: 18 }}>chat</span>
              </a>
            )}
          </>
        )}
        <button onClick={onEdit} aria-label="Edit" className="p-1.5 rounded-full hover:bg-surface-container">
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>edit</span>
        </button>
        {student.active ? (
          <button onClick={onDeactivate} className="p-1.5 rounded-full hover:bg-surface-container" aria-label="Mark as left">
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>logout</span>
          </button>
        ) : (
          <button onClick={onReactivate} className="p-1.5 rounded-full hover:bg-surface-container" aria-label="Reactivate">
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>login</span>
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
