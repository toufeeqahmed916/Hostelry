import { useTranslation } from 'react-i18next';
import { Badge } from '../../components/ui/Field';
import type { Student } from '../../types';
import type { RentStatus } from './useStudentPaymentInfo';

// Translation keys under tenants.status.
const LABELS: Record<'short' | 'long', Record<Exclude<RentStatus, 'inactive'>, string>> = {
  short: { paid: 'paid', partial: 'partial', overdue: 'overdue', unpaid: 'unpaid', upcoming: 'upcoming' },
  long: { paid: 'paidThisMonth', partial: 'partiallyPaid', overdue: 'overdue', unpaid: 'pending', upcoming: 'upcoming' },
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
  const { t } = useTranslation();
  if (status === 'inactive') {
    return <Badge tone="neutral">{variant === 'long' ? t('tenants.leftOn', { date: `${student.leftMonth}/${student.leftYear}` }) : t('common.inactive')}</Badge>;
  }
  return <Badge tone={TONE[status]}>{t(`tenants.status.${LABELS[variant][status]}`)}</Badge>;
}
