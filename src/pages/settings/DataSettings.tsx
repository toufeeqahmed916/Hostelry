import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import Modal from '../../components/ui/Modal';
import { toast } from '../../components/ui/toast';
import { useAuth } from '../../contexts/AuthContext';
import { parseCsv, toCsv } from '../../domain/csv';
import { checkImport, TEMPLATE_ROWS, type ImportProblem, type ImportRow } from '../../domain/tenantImport';
import { getAllRooms } from '../../lib/rooms';
import { getAllStudents } from '../../lib/tenants';
import { getAllGuests } from '../../lib/guests';
import { refreshRentRows } from '../../lib/payments';
import { addTenant } from '../../lib/newTenant';
import { download } from '../receipts/shareReceipt';
import { formatPKR } from '../../utils/format';
import { EXPORTS, exportTable } from './dataExport';

const saveCsv = (rows: (string | number | boolean | null | undefined)[][], name: string) =>
  download(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }), name);

// Bring tenants in from Excel (saved as CSV), and download all data.
export default function DataSettings() {
  const { t } = useTranslation();
  const { hostel } = useAuth();
  const hostelId = hostel!.id;
  const qc = useQueryClient();
  const [check, setCheck] = useState<{ rows: ImportRow[]; problems: ImportProblem[] } | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [exporting, setExporting] = useState<string | null>(null);

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const [rooms, students, guests] = await Promise.all([getAllRooms(hostelId), getAllStudents(hostelId), getAllGuests(hostelId)]);
      const taken = [...students, ...guests].filter((p) => p.active).map((p) => ({ roomId: p.roomId, bed: p.bed }));
      setCheck(
        checkImport(parseCsv(await file.text()), rooms, taken, {
          missingColumns: (cols) => t('dataTools.missingColumns', { cols }),
          nameMissing: t('dataTools.nameMissing'),
          roomNotFound: (room) => t('dataTools.roomNotFound', { room }),
          bedNotFound: (bed, room) => t('dataTools.bedNotFound', { bed, room }),
          bedTaken: (bed, room) => t('dataTools.bedTaken', { bed, room }),
          roomFull: (room) => t('dataTools.roomFull', { room }),
          rentInvalid: t('dataTools.rentInvalid'),
          depositInvalid: t('dataTools.depositInvalid'),
          dateInvalid: t('dataTools.dateInvalid'),
          dateFuture: t('dataTools.dateFuture'),
        })
      );
    } catch {
      toast.error(t('dataTools.readFailed'));
    }
  };

  const runImport = async () => {
    if (!check) return;
    let done = 0;
    setProgress(0);
    try {
      for (const r of check.rows) {
        await addTenant(
          hostelId,
          {
            student: { name: r.name, phone: r.phone, cnic: r.cnic, roomId: r.roomId, bed: r.bed, rent: r.rent, joinDate: r.joinDate, payMethod: 'Cash', reminderLanguage: null },
            deposit: r.deposit,
            monthsPaid: 0,
            mode: 'cash',
            tid: null,
          },
          { refresh: false }
        );
        setProgress(++done);
      }
      await refreshRentRows(hostelId).catch(() => undefined);
      toast.success(t('dataTools.imported', { count: done }));
      setCheck(null);
    } catch {
      toast.error(t('dataTools.importStopped', { done, total: check.rows.length }));
    } finally {
      setProgress(null);
      ['students', 'payments-all', 'deposits', 'rooms'].forEach((k) => qc.invalidateQueries({ queryKey: [k, hostelId] }));
    }
  };

  const runExport = async (key: string) => {
    setExporting(key);
    try {
      const date = new Date().toISOString().slice(0, 10);
      for (const e of EXPORTS.filter((x) => key === 'all' || x.key === key)) {
        saveCsv(await exportTable(e.key, hostelId), `hostelry-${e.key}-${date}.csv`);
        await new Promise((res) => setTimeout(res, 300)); // browsers allow back-to-back downloads with a gap
      }
    } catch {
      toast.error(t('errors.generic'));
    } finally {
      setExporting(null);
    }
  };

  const btn = 'px-3 py-2 rounded-full bg-surface-container text-xs font-semibold disabled:opacity-50';

  return (
    <div>
      <p className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wide mb-2">{t('dataTools.title')}</p>
      <div className="bg-surface-card rounded-xl custom-shadow p-md space-y-4">
        <div>
          <p className="text-body-sm font-semibold">{t('dataTools.importTitle')}</p>
          <p className="text-xs text-on-surface-variant mt-0.5 mb-2">{t('dataTools.importHint')}</p>
          <div className="flex flex-wrap gap-2">
            <button className={btn} onClick={() => saveCsv(TEMPLATE_ROWS, 'hostelry-tenants-template.csv')}>{t('dataTools.template')}</button>
            <label className={`${btn} cursor-pointer bg-primary text-on-primary`}>
              {t('dataTools.chooseFile')}
              <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => { void pickFile(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
          </div>
        </div>

        <div className="border-t border-border-subtle pt-4">
          <p className="text-body-sm font-semibold">{t('dataTools.exportTitle')}</p>
          <p className="text-xs text-on-surface-variant mt-0.5 mb-2">{t('dataTools.exportHint')}</p>
          <div className="flex flex-wrap gap-2">
            <button className={`${btn} bg-primary text-on-primary`} disabled={!!exporting} onClick={() => runExport('all')}>
              {exporting === 'all' ? t('common.loading') : t('dataTools.exportAll')}
            </button>
            {EXPORTS.map((e) => (
              <button key={e.key} className={btn} disabled={!!exporting} onClick={() => runExport(e.key)}>{t(e.label)}</button>
            ))}
          </div>
        </div>
      </div>

      <Modal open={!!check} onClose={() => progress === null && setCheck(null)} title={t('dataTools.previewTitle')}>
        {check && (
          <div className="space-y-3">
            <p className="text-body-sm">{t('dataTools.readyCount', { count: check.rows.length })}</p>
            {check.rows.length > 0 && (
              <ul className="max-h-56 overflow-y-auto rounded-xl bg-surface-container-low divide-y divide-border-subtle text-body-sm">
                {check.rows.map((r) => (
                  <li key={r.line} className="px-3 py-2 flex justify-between gap-2">
                    <span className="truncate">{r.name}</span>
                    <span className="text-on-surface-variant whitespace-nowrap">{`${r.roomName} · ${r.bed} · ${formatPKR(r.rent)}`}</span>
                  </li>
                ))}
              </ul>
            )}
            {check.problems.length > 0 && (
              <div>
                <p className="text-body-sm font-semibold text-error">{t('dataTools.problemCount', { count: check.problems.length })}</p>
                <ul className="mt-1 max-h-40 overflow-y-auto text-xs space-y-1">
                  {check.problems.map((p) => (
                    <li key={p.line}><span className="font-semibold">{t('dataTools.line', { line: p.line })}</span> {p.message}</li>
                  ))}
                </ul>
                <p className="text-xs text-on-surface-variant mt-1">{t('dataTools.problemHint')}</p>
              </div>
            )}
            <button
              onClick={runImport}
              disabled={check.rows.length === 0 || progress !== null}
              className="w-full py-3.5 rounded-full bg-primary text-on-primary font-bold disabled:opacity-50"
            >
              {progress !== null ? t('dataTools.importing', { done: progress, total: check.rows.length }) : t('dataTools.importNow', { count: check.rows.length })}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
