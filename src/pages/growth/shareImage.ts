import { download, receiptPng } from '../receipts/shareReceipt';

// Turns a card on screen into a PNG and shares it (phones) or saves it (computers).
// Returns 'shared', 'saved' or 'none' (share sheet closed).
export async function shareCardImage(node: HTMLElement, fileName: string, text: string): Promise<'shared' | 'saved' | 'none'> {
  const blob = await receiptPng(node);
  const file = new File([blob], fileName, { type: 'image/png' });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text });
      return 'shared';
    }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return 'none';
  }
  download(blob, fileName);
  return 'saved';
}

export async function saveCardImage(node: HTMLElement, fileName: string) {
  download(await receiptPng(node), fileName);
}

// Opens WhatsApp with a message; the owner picks the chat.
export const openWhatsAppText = (text: string) => window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
