import { PointerEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Overlay from './Overlay';

// Popup. On phones it is a bottom sheet: grab the handle (or the title bar)
// and drag it down to close, or tap the dark area above it. On wider screens
// it is a centred box with a close button.
const CLOSE_DISTANCE = 110; // px dragged down that closes the sheet
const CLOSE_SPEED = 0.6; // px per ms: a quick flick also closes it

export default function Modal({
  open, onClose, title, children,
}: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const { t } = useTranslation();
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ y: number; time: number } | null>(null);
  const closing = useRef(false);

  useEffect(() => {
    if (open) {
      setDragY(0);
      closing.current = false;
    }
  }, [open]);

  if (!open) return null;

  const isPhone = () => window.matchMedia('(max-width: 767px)').matches;

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!isPhone() || (e.target as HTMLElement).closest('button')) return;
    start.current = { y: e.clientY, time: Date.now() };
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!start.current) return;
    setDragY(Math.max(0, e.clientY - start.current.y));
  };

  const onUp = () => {
    if (!start.current) return;
    const speed = dragY / Math.max(1, Date.now() - start.current.time);
    start.current = null;
    setDragging(false);
    if (dragY > CLOSE_DISTANCE || speed > CLOSE_SPEED) {
      closing.current = true;
      setDragY(window.innerHeight); // slide away, then close
      window.setTimeout(onClose, 200);
    } else {
      setDragY(0); // snap back
    }
  };

  return (
    <Overlay onClose={onClose} className="items-end md:items-center p-0 md:p-md">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="sheet-enter bg-surface-card w-full md:max-w-lg md:rounded-xl rounded-t-3xl max-h-[92vh] overflow-y-auto overscroll-contain custom-shadow"
        style={{
          transform: dragY ? `translateY(${dragY}px)` : undefined,
          transition: dragging ? 'none' : 'transform 0.2s ease-out',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="sticky top-0 z-10 bg-surface-card border-b border-border-subtle touch-none md:touch-auto select-none md:select-auto cursor-grab md:cursor-auto"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          {/* Drag handle, phones only */}
          <div className="md:hidden flex justify-center pt-2.5 pb-1" aria-hidden>
            <span className="w-10 h-1.5 rounded-full bg-outline-variant" />
          </div>
          <div className="flex items-center justify-between px-lg pb-md pt-1 md:pt-md">
            <h3 className="font-headline-sm text-headline-sm">{title}</h3>
            <button onClick={onClose} aria-label={t('common.close')} className="hidden md:inline-flex p-1 rounded-full hover:bg-surface-container">
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
        </div>
        <div className="p-lg" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 24px)' }}>{children}</div>
      </div>
    </Overlay>
  );
}
