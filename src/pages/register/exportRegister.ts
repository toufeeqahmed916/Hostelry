import i18n from '../../i18n';
import { toCsv } from '../../domain/csv';
import { registerTable, toTsv, type RegisterRow } from '../../domain/register';
import { download } from '../receipts/shareReceipt';
import { todayISO } from '../../lib/errors';

// Download / copy / print the Hotel Eye register in the app's language.

const table = (rows: RegisterRow[]) => {
  const t = i18n.t.bind(i18n);
  return registerTable(rows, {
    headers: [
      t('register.cols.type'), t('register.cols.name'), t('register.cols.father'), t('register.cols.cnic'), t('register.cols.phone'),
      t('register.cols.address'), t('register.cols.room'), t('register.cols.bed'), t('register.cols.checkIn'), t('register.cols.checkOut'),
    ],
    tenant: t('register.tenant'),
    guest: t('register.guest'),
    staying: t('register.staying'),
  });
};

export const downloadRegister = (rows: RegisterRow[]) =>
  download(new Blob([toCsv(table(rows))], { type: 'text/csv;charset=utf-8' }), `register-${todayISO()}.csv`);

export const copyRegister = (rows: RegisterRow[]) => navigator.clipboard.writeText(toTsv(table(rows)));

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

// Opens a plain printable page (A4 landscape) and the print dialog.
export const printRegister = (rows: RegisterRow[], hostelName: string) => {
  const [head, ...body] = table(rows);
  const rtl = i18n.language === 'ur';
  const html = `<!doctype html><html dir="${rtl ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><title>${esc(i18n.t('register.title'))}</title>
<style>@page{size:A4 landscape;margin:12mm}body{font-family:Arial,sans-serif;font-size:11px;color:#111}h1{font-size:16px;margin:0}
p{margin:2px 0 10px;color:#555}table{width:100%;border-collapse:collapse}th,td{border:1px solid #999;padding:4px 6px;text-align:start;vertical-align:top}
th{background:#eee}</style></head><body><h1>${esc(hostelName)} · ${esc(i18n.t('register.title'))}</h1>
<p>${esc(i18n.t('register.printedOn', { date: todayISO(), count: rows.length }))}</p>
<table><thead><tr><th>#</th>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
<tbody>${body.map((r, i) => `<tr><td>${i + 1}</td>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>
</body></html>`;
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.open();
  w.document.write(html);
  w.document.close();
  // Printed from here, not by a script inside the page: the site's security rules block inline scripts.
  w.focus();
  setTimeout(() => w.print(), 250);
  return true;
};
