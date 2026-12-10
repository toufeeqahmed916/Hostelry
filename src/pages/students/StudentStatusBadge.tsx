import { Badge } from '../../components/ui/Field';
import type { Student } from '../../types';
import type { RentStatus } from './useStudentPaymentInfo';

const LABELS: Record<'short' | 'long', Record<Exclude<RentStatus, 'inactive'>, string>> = {
  short: { paid: 'Paid', partial: 'Partial', overdue: 'Overdue', unpaid: 'Unpaid', upcoming: 'Upcoming' },
  long: { paid: 'Paid this month', partial: 'Partially paid', overdue: 'Overdue', unpaid: 'Pending', upcoming: 'Upcoming' },
};
const TONE = { paid: 'success', partial: 'amber', overdue: 'error', unpaid: 'amber', upcoming: 'neutral' } as const;

export default function StudentStatusBadge({
  status,
  student,
  variant = 'short',
}: {
  status: RentStatus;
  student: Student;
  variant?: 'short' | 'long';
}) {
  if (status === 'inactive') {
    return <Badge tone="neutral">{variant === 'long' ? `Left ${student.leftMonth}/${student.leftYear}` : 'Inactive'}</Badge>;
  }
  return <Badge tone={TONE[status]}>{LABELS[variant][status]}</Badge>;
}
