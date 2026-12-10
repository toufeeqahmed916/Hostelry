import { ReactNode, useEffect } from 'react';
import { createPortal } from 'react-dom';

// Full-screen dimmed layer for popups. Drawn straight into <body> (a portal),
// so the top bar, sidebar and buttons can never show through it, and the
// page behind stops scrolling while it is open.
export default function Overlay({
  onClose,
  className = '',
  children,
}: {
  onClose: () => void;
  className?: string;
  children: ReactNode;
}) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return createPortal(
    <div className={`fixed inset-0 z-[100] bg-black/40 flex justify-center ${className}`} onClick={onClose}>
      {children}
    </div>,
    document.body
  );
}
