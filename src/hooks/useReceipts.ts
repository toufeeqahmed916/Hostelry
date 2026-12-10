import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import i18n from '../i18n';
import { issueReceipt, receiptLanguageFor, type IssueInput, type ReceiptLine } from '../lib/receipts';
import { showReceipt } from '../pages/receipts/ReceiptHost';
import { toast } from '../components/ui/toast';
import type { PayMode, Student } from '../types';

// Makes a numbered receipt and opens it, ready to send. Never throws:
// the payment is already saved, a missing receipt must not undo that.
export function useReceipts() {
  const { hostel } = useAuth();
  const qc = useQueryClient();

  const issue = async (input: Omit<IssueInput, 'hostelId' | 'organizationId' | 'language'> & { student: Student }) => {
    if (!hostel) return null;
    try {
      const r = await issueReceipt({
        ...input,
        hostelId: hostel.id,
        organizationId: hostel.organizationId,
        language: receiptLanguageFor(input.student, i18n.language),
      });
      if (r) {
        qc.invalidateQueries({ queryKey: ['receipts', input.student.id] });
        showReceipt(r);
      }
      return r;
    } catch {
      toast.error(i18n.t('receipt.issueFailed'));
      return null;
    }
  };

  // Rent collected for one month.
  const rentReceipt = (a: {
    student: Student;
    month: number;
    year: number;
    received: number;
    balance: number;
    paymentId?: string | null;
    mode?: PayMode | null;
    tid?: string | null;
  }) => {
    if (a.received <= 0) return Promise.resolve(null);
    const lines: ReceiptLine[] = [{ type: 'rent', amount: a.received, month: a.month, year: a.year }];
    return issue({
      student: a.student,
      kind: 'rent',
      lines,
      amount: a.received,
      balance: a.balance,
      month: a.month,
      year: a.year,
      paymentId: a.paymentId,
      payMode: a.mode,
      tid: a.tid,
    });
  };

  return { issue, rentReceipt };
}
