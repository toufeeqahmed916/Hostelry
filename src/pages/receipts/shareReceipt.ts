import i18n from '../../i18n';
import { UserError } from '../../lib/errors';
import { receiptLink, type Receipt } from '../../lib/receipts';
import { buildWhatsAppLink } from '../../utils/whatsapp';
import { formatMoneyIn } from '../../utils/format';

// Turning the receipt into an image or PDF and sending it.
// html-to-image and jspdf are big, so they load only when used.

const fileName = (r: Receipt, ext: string) => `${r.number}.${ext}`;

export async function receiptPng(node: HTMLElement): Promise<Blob> {
  const { toBlob } = await import('html-to-image');
  await document.fonts?.ready;
  const blob = await toBlob(node, { pixelRatio: 2, backgroundColor: '#ffffff', cacheBust: true });
  if (!blob) throw new UserError(i18n.t('receipt.imageFailed'));
  return blob;
}

export async function receiptPdf(node: HTMLElement): Promise<Blob> {
  const [{ toJpeg }, { jsPDF }] = await Promise.all([import('html-to-image'), import('jspdf')]);
  await document.fonts?.ready;
  // JPEG keeps the file small enough to send on weak mobile data.
  const dataUrl = await toJpeg(node, { pixelRatio: 2, quality: 0.9, backgroundColor: '#ffffff', cacheBust: true });
  const w = node.offsetWidth;
  const h = node.offsetHeight;
  // Page the same shape as the receipt, in points (1px = 0.75pt).
  const pdf = new jsPDF({ unit: 'pt', format: [w * 0.75 + 36, h * 0.75 + 36] });
  pdf.addImage(dataUrl, 'JPEG', 18, 18, w * 0.75, h * 0.75);
  return pdf.output('blob');
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const downloadPng = async (node: HTMLElement, r: Receipt) => download(await receiptPng(node), fileName(r, 'png'));
export const downloadPdf = async (node: HTMLElement, r: Receipt) => download(await receiptPdf(node), fileName(r, 'pdf'));

// Short message that goes with the receipt, in the receipt's language.
export const receiptMessage = (r: Receipt): string => {
  const t = i18n.getFixedT(r.language);
  const lines = [
    t('receipt.message', { name: r.snapshot.tenantName, amount: formatMoneyIn(r.language, r.amount), number: r.number }),
    r.token ? t('receipt.messageLink', { link: receiptLink(r.token) }) : '',
    r.snapshot.hostelName,
  ];
  return lines.filter(Boolean).join('\n');
};

// Phones that can share files (most Android Chrome, iOS Safari) send the
// picture straight into WhatsApp. Others open WhatsApp with the link.
export async function shareReceipt(node: HTMLElement, r: Receipt): Promise<'shared' | 'whatsapp' | 'none'> {
  const text = receiptMessage(r);
  try {
    const file = new File([await receiptPng(node)], fileName(r, 'png'), { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text });
      return 'shared';
    }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return 'none'; // closed the share sheet
  }
  const link = buildWhatsAppLink(r.snapshot.tenantPhone, text) ?? `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(link, '_blank', 'noopener');
  return 'whatsapp';
}
