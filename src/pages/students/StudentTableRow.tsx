import { useRef, useState } from 'react';
import PartialPaymentModal from '../../components/PartialPaymentModal';
import { formatDate, formatPKR } from '../../utils/format';
import type { Student } from '../../types';
import StudentStatusBadge from './StudentStatusBadge';
import { useStudentPaymentInfo } from './useStudentPaymentInfo';

export interface StudentRowProps {
  student: Student;
  hostelId: string;
  month: number;
  year: number;
  onView: () => void;
  onEdit: () => void;
  onDeactivate: () => void;
  onReactivate: () => void;
}

const MENU_HEIGHT = 220;
const MENU_WIDTH = 192;
const menuItem = 'w-full text-left px-4 py-2.5 text-body-sm hover:bg-surface-container-low flex items-center gap-2';

// Desktop table row with a "more" menu.
export default function StudentTableRow({ student, hostelId, month, year, onView, onEdit, onDeactivate, onReactivate }: StudentRowProps) {
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; openUp: boolean } | null>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const { payment, payMut, isPartiallyPaid, reminderLink, status } = useStudentPaymentInfo(student, hostelId, month, year);

  const closeMenu = () => setMenuPos(null);
  const toggleMenu = () => {
    if (menuPos) return closeMenu();
    const rect = menuBtnRef.current?.getBoundingClientRect();
    if (!rect) return;
    const openUp = window.innerHeight - rect.bottom < MENU_HEIGHT;
    setMenuPos({ top: openUp ? rect.top - 4 : rect.bottom + 4, left: rect.right - MENU_WIDTH, openUp });
  };

  return (
    <tr className="hover:bg-surface-container-low transition-colors group h-16">
      <td className="px-5 py-3 cursor-pointer" onClick={onView}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-on-surface text-surface flex items-center justify-center font-bold text-sm shrink-0">
            {student.name[0]?.toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-body-md text-on-surface truncate">{student.name}</p>
            <p className="text-[11px] text-on-surface-variant">
              {student.active ? `Joined ${formatDate(student.joinDate)}` : `Left ${student.leftMonth}/${student.leftYear}`}
            </p>
          </div>
        </div>
      </td>
      <td className="px-5 py-3 text-body-md cursor-pointer" onClick={onView}>{student.roomName ?? '–'} · Bed {student.bed}</td>
      <td className="px-5 py-3 font-semibold text-body-md cursor-pointer" onClick={onView}>{formatPKR(student.rent)}</td>
      <td className="px-5 py-3">
        <StudentStatusBadge status={status} student={student} />
      </td>
      <td className="px-5 py-3 text-right relative">
        <button
          ref={menuBtnRef}
          onClick={toggleMenu}
          aria-label={`Actions for ${student.name}`}
          className="p-2 rounded-lg hover:bg-surface-container transition-colors text-on-surface-variant"
        >
          <span className="material-symbols-outlined" style={{ fontSize: 20 }}>more_vert</span>
        </button>
        {menuPos && (
          <>
            <div className="fixed inset-0 z-10" onClick={closeMenu} />
            <div
              className="fixed z-20 bg-surface-card border border-border-subtle rounded-lg custom-shadow-lg py-1 w-48 text-left"
              style={{ top: menuPos.top, left: menuPos.left, transform: menuPos.openUp ? 'translateY(-100%)' : undefined }}
            >
              {student.active && payment && !payment.paid && (
                <button onClick={() => { setPayModalOpen(true); closeMenu(); }} className={menuItem}>
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }}>payments</span>
                  {isPartiallyPaid ? 'Collect rest' : 'Mark paid'}
                </button>
              )}
              {reminderLink && (
                <a href={reminderLink} target="_blank" rel="noreferrer" onClick={closeMenu} className={`${menuItem} text-success-green`}>
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }}>chat</span>
                  WhatsApp reminder
                </a>
              )}
              <button onClick={() => { onEdit(); closeMenu(); }} className={menuItem}>
                <span className="material-symbols-outlined" style={{ fontSize: 18 }}>edit</span>
                Edit
              </button>
              {student.active ? (
                <button onClick={() => { closeMenu(); onDeactivate(); }} className={`${menuItem} text-error`}>
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }}>logout</span>
                  Mark as left
                </button>
              ) : (
                <button onClick={() => { onReactivate(); closeMenu(); }} className={menuItem}>
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }}>login</span>
                  Reactivate
                </button>
              )}
            </div>
          </>
        )}
      </td>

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
    </tr>
  );
}
