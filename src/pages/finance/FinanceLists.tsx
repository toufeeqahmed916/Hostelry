import { Badge } from '../../components/ui/Field';
import type { Period } from '../../domain/period';
import type { Expense, Guest, Payment, Student } from '../../types';
import { formatDate, formatPKR, getInitials } from '../../utils/format';
import RentRow from './RentRow';

const GUEST_COLOR = '#0891b2';

function Empty({ text }: { text: string }) {
  return (
    <div className="bg-surface-card rounded-xl p-lg text-center custom-shadow">
      <p className="text-body-sm text-on-surface-variant">{text}</p>
    </div>
  );
}

export function IncomeList({
  students, guests, period, periodText, hostelId, paymentOf, onChanged,
}: {
  students: Student[];
  guests: Guest[];
  period: Period | null;
  periodText: string;
  hostelId: string;
  paymentOf: (studentId: string) => Payment | undefined;
  onChanged: () => void;
}) {
  return (
    <div className="space-y-3">
      {students.map((s) => (
        <RentRow key={s.id} student={s} payment={paymentOf(s.id)} period={period} hostelId={hostelId} onChanged={onChanged} />
      ))}

      {guests.length > 0 && (
        <div className="flex items-center gap-2 mt-2">
          <span className="w-1 h-4 rounded" style={{ backgroundColor: GUEST_COLOR }} />
          <span className="text-xs font-bold text-on-surface-variant tracking-wide">
            GUEST STAYS — {guests.length} GUEST{guests.length !== 1 ? 'S' : ''}
          </span>
        </div>
      )}
      {guests.map((g) => (
        <div key={g.id} className="bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3">
          <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm text-white shrink-0" style={{ backgroundColor: GUEST_COLOR }}>
            {getInitials(g.name)}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-body-sm text-body-sm font-bold truncate">{g.name}</p>
            <p className="text-xs text-on-surface-variant truncate">{g.days} day stay · {formatDate(g.checkInDate)} · {g.roomName ?? '–'} · {g.bed}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-bold text-body-sm">{formatPKR(g.totalAmount)}</span>
            {g.active ? <Badge tone="success">Paid</Badge> : <Badge tone="neutral">Checked out</Badge>}
          </div>
        </div>
      ))}

      {students.length === 0 && guests.length === 0 && <Empty text={`No income records for ${periodText}.`} />}
    </div>
  );
}

export function ExpenseList({ expenses, periodText, onDelete }: { expenses: Expense[]; periodText: string; onDelete: (e: Expense) => void }) {
  return (
    <div className="space-y-3">
      {expenses.map((e) => (
        <div key={e.id} className="bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-error-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-error" style={{ fontSize: 18 }}>receipt_long</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-body-sm text-body-sm font-bold truncate">{e.category}</p>
            <p className="text-xs text-on-surface-variant truncate">{e.description || '—'} · {formatDate(e.date)}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-bold text-body-sm text-error-red">-{formatPKR(e.amount)}</span>
            <button onClick={() => onDelete(e)} aria-label="Delete expense" className="p-1.5 rounded-full hover:bg-surface-container">
              <span className="material-symbols-outlined text-error" style={{ fontSize: 18 }}>delete</span>
            </button>
          </div>
        </div>
      ))}
      {expenses.length === 0 && <Empty text={`No expenses recorded for ${periodText}.`} />}
    </div>
  );
}
