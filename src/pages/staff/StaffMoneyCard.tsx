import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { staffMoneyByMonth } from '../../domain/salary';
import { formatPKR, monthName } from '../../utils/format';
import type { SalaryPayment, StaffAdvance } from '../../types';

// "Money given": what one staff member got, counted in the month the cash left
// (salary + advances), with the all-time total. Same rule as the monthly hisaab.
export default function StaffMoneyCard({ salaries, advances, month, year }: {
  salaries: SalaryPayment[];
  advances: StaffAdvance[];
  month: number;
  year: number;
}) {
  const { t } = useTranslation();
  const [showAll, setShowAll] = useState(false);
  const rows = staffMoneyByMonth(salaries, advances);
  const key = `${year}-${String(month).padStart(2, '0')}`;
  const now = rows.find((r) => r.key === key) ?? { salary: 0, advances: 0, total: 0 };
  const allTime = rows.reduce((s, r) => s + r.total, 0);
  const list = showAll ? rows : rows.slice(0, 4);

  return (
    <section className="bg-surface-card rounded-3xl p-md custom-shadow">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-on-surface-variant">{t('staff.money.thisMonth', { month: `${monthName(month)} ${year}` })}</p>
          <p className="font-currency-display text-[26px] leading-tight">{formatPKR(now.total)}</p>
          <p className="text-xs text-on-surface-variant mt-0.5">
            {t('staff.money.split', { salary: formatPKR(now.salary), advance: formatPKR(now.advances) })}
          </p>
        </div>
        <div className="text-end shrink-0">
          <p className="text-xs text-on-surface-variant">{t('staff.money.allTime')}</p>
          <p className="font-bold text-body-md">{formatPKR(allTime)}</p>
        </div>
      </div>

      {rows.length > 0 && (
        <div className="mt-3 border-t border-border-subtle pt-2">
          {list.map((r) => (
            <div key={r.key} className="flex items-center justify-between gap-2 py-1.5 text-body-sm">
              <span className="text-on-surface-variant">{monthName(r.month)} {r.year}</span>
              <span className="text-xs text-on-surface-variant truncate">
                {r.advances > 0 ? t('staff.money.split', { salary: formatPKR(r.salary), advance: formatPKR(r.advances) }) : ''}
              </span>
              <span className="font-semibold shrink-0">{formatPKR(r.total)}</span>
            </div>
          ))}
          {rows.length > 4 && (
            <button onClick={() => setShowAll(!showAll)} className="w-full text-xs font-semibold text-primary pt-1">
              {showAll ? t('staff.money.showLess') : t('staff.money.showAll', { count: rows.length })}
            </button>
          )}
        </div>
      )}
      <p className="text-[11px] text-on-surface-variant mt-2">{t('staff.money.rule')}</p>
    </section>
  );
}
