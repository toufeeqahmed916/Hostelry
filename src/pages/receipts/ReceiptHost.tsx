import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from '../../components/ui/Modal';
import { toast } from '../../components/ui/toast';
import { ensureLanguageLoaded } from '../../i18n';
import { receiptLink, type Receipt } from '../../lib/receipts';
import ReceiptCard from './ReceiptCard';
import { downloadPdf, downloadPng, shareReceipt } from './shareReceipt';

// One receipt popup for the whole app. Call showReceipt(r) from anywhere
// (for example right after a payment is saved). Mounted once in main.tsx.

let listener: ((r: Receipt | null) => void) | null = null;
export const showReceipt = (r: Receipt | null) => listener?.(r);

export default function ReceiptHost() {
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  useEffect(() => {
    listener = (r) => {
      if (!r) return setReceipt(null);
      // Urdu text must be loaded before an Urdu receipt is drawn.
      ensureLanguageLoaded(r.language).catch(() => undefined).finally(() => setReceipt(r));
    };
    return () => { listener = null; };
  }, []);
  return <ReceiptSheet receipt={receipt} onClose={() => setReceipt(null)} />;
}

export function ReceiptSheet({ receipt, onClose }: { receipt: Receipt | null; onClose: () => void }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const run = (key: string, fn: () => Promise<unknown>) => async () => {
    if (!ref.current || busy) return;
    setBusy(key);
    try {
      await fn();
    } catch {
      toast.error(t('receipt.imageFailed'));
    } finally {
      setBusy(null);
    }
  };

  const copyLink = async () => {
    if (!receipt?.token) return;
    try {
      await navigator.clipboard.writeText(receiptLink(receipt.token));
      toast.success(t('receipt.linkCopied'));
    } catch {
      toast.error(t('errors.generic'));
    }
  };

  const btn = 'flex flex-col items-center gap-1 py-2.5 rounded-xl bg-surface-container-low text-xs font-semibold disabled:opacity-50';

  return (
    <Modal open={!!receipt} onClose={onClose} title={receipt ? t('receipt.sheetTitle', { number: receipt.number }) : ''}>
      {receipt && (
        <div className="space-y-4">
          <ReceiptCard ref={ref} receipt={receipt} />
          <button
            onClick={run('share', () => shareReceipt(ref.current!, receipt))}
            disabled={!!busy}
            className="w-full py-3.5 rounded-full bg-[#25D366] text-white font-bold flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 20 }}>send</span>
            {busy === 'share' ? t('receipt.preparing') : t('receipt.sendWhatsApp')}
          </button>
          <div className="grid grid-cols-3 gap-2">
            <button className={btn} disabled={!!busy} onClick={run('png', () => downloadPng(ref.current!, receipt))}>
              <span className="material-symbols-outlined" style={{ fontSize: 20 }}>image</span>
              {t('receipt.image')}
            </button>
            <button className={btn} disabled={!!busy} onClick={run('pdf', () => downloadPdf(ref.current!, receipt))}>
              <span className="material-symbols-outlined" style={{ fontSize: 20 }}>picture_as_pdf</span>
              {t('receipt.pdf')}
            </button>
            <button className={btn} disabled={!receipt.token} onClick={copyLink}>
              <span className="material-symbols-outlined" style={{ fontSize: 20 }}>link</span>
              {t('receipt.copyLink')}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
