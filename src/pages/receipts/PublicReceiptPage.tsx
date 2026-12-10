import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ensureLanguageLoaded } from '../../i18n';
import { getPublicReceipt } from '../../lib/receipts';
import ReceiptCard from './ReceiptCard';
import { downloadPdf, downloadPng } from './shareReceipt';

// /r/:token, opened from the WhatsApp message. No login needed: the long
// secret token in the link is the only way to see this one receipt.
export default function PublicReceiptPage() {
  const { token = '' } = useParams();
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const q = useQuery({ queryKey: ['public-receipt', token], queryFn: () => getPublicReceipt(token), retry: 1 });
  const receipt = q.data ?? null;

  useEffect(() => {
    if (!receipt) return;
    ensureLanguageLoaded(receipt.language).catch(() => undefined).finally(() => setReady(true));
    document.title = `${receipt.number} | ${receipt.snapshot.hostelName}`;
  }, [receipt]);

  return (
    <div className="min-h-screen bg-[#f3f4f6] flex flex-col items-center justify-center p-4 gap-4">
      {q.isLoading || (receipt && !ready) ? (
        <p className="text-sm text-[#6b7280]">{t('common.loading')}</p>
      ) : !receipt ? (
        <div className="text-center max-w-xs">
          <span className="material-symbols-outlined text-[#9ca3af]" style={{ fontSize: 40 }}>receipt_long</span>
          <p className="font-semibold mt-2 text-[#111827]">{t('receipt.notFound')}</p>
          <p className="text-sm text-[#6b7280] mt-1">{t('receipt.notFoundHint')}</p>
        </div>
      ) : (
        <>
          <ReceiptCard ref={ref} receipt={receipt} />
          <div className="flex gap-2 w-full max-w-[380px]">
            <button onClick={() => ref.current && downloadPng(ref.current, receipt)} className="flex-1 py-3 rounded-full bg-white border border-[#e5e7eb] text-sm font-semibold text-[#111827]">
              {t('receipt.image')}
            </button>
            <button onClick={() => ref.current && downloadPdf(ref.current, receipt)} className="flex-1 py-3 rounded-full bg-[#111827] text-white text-sm font-semibold">
              {t('receipt.pdf')}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
