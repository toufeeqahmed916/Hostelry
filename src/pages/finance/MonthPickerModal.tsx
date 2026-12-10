import { createPortal } from 'react-dom';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getCurrentPeriod, type Period } from '../../domain/period';
import { monthShort } from '../../utils/format';

const FIRST_YEAR = 2020;

// Pick any past month (future months are disabled).
export default function MonthPickerModal({
  selected, onSelect, onClose,
}: {
  selected: Period | null; onSelect: (p: Period) => void; onClose: () => void;
}) {
  const { t } = useTranslation();
  const MONTHS = Array.from({ length: 12 }, (_, i) => monthShort(i + 1));
  const current = getCurrentPeriod();
  const [year, setYear] = useState(selected?.year ?? current.year);

  return createPortal(
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[100] p-4" onClick={onClose}>
      <div className="bg-surface-card rounded-3xl p-lg w-full max-w-xs" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <button onClick={() => setYear((y) => Math.max(FIRST_YEAR, y - 1))} aria-label={t('period.previousYear')} className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center">
            <span className="material-symbols-outlined rtl-flip" style={{ fontSize: 18 }}>chevron_left</span>
          </button>
          <span className="font-headline-sm text-headline-sm">{year}</span>
          <button onClick={() => setYear((y) => Math.min(current.year, y + 1))} aria-label={t('period.nextYear')} className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center">
            <span className="material-symbols-outlined rtl-flip" style={{ fontSize: 18 }}>chevron_right</span>
          </button>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {MONTHS.map((m, i) => {
            const isSelected = selected?.month === i + 1 && selected?.year === year;
            const isFuture = year === current.year && i + 1 > current.month;
            return (
              <button
                key={m}
                disabled={isFuture}
                onClick={() => onSelect({ month: i + 1, year })}
                className={`py-2.5 rounded-lg text-body-sm font-semibold ${isSelected ? 'bg-primary text-on-primary' : isFuture ? 'bg-surface-container-low text-outline-variant' : 'bg-surface-container text-on-surface'}`}
              >
                {m}
              </button>
            );
          })}
        </div>
        <button onClick={onClose} className="w-full mt-4 py-3 bg-surface-container rounded-full font-label-md text-label-md">
          {t('common.cancel')}
        </button>
      </div>
    </div>,
    document.body
  );
}
