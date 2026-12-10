import type { ReactNode } from 'react';

// Shown when a list has nothing in it: says what the list is for and
// offers the next step (e.g. "Add your first room").
export default function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon: string;
  title: string;
  message?: string;
  action?: ReactNode;
}) {
  return (
    <div className="bg-surface-card rounded-xl p-lg custom-shadow flex flex-col items-center text-center">
      <div className="w-14 h-14 rounded-full bg-surface-container flex items-center justify-center mb-3">
        <span className="material-symbols-outlined text-on-surface-variant" style={{ fontSize: 28 }}>{icon}</span>
      </div>
      <p className="font-headline-sm text-headline-sm text-on-surface">{title}</p>
      {message && <p className="text-body-sm text-on-surface-variant mt-1 max-w-sm">{message}</p>}
      {action && <div className="mt-md">{action}</div>}
    </div>
  );
}

// The standard "Add …" button used inside an empty state.
export function EmptyAction({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="px-5 py-2.5 bg-primary text-on-primary rounded-full font-label-md text-label-md inline-flex items-center gap-2">
      <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
      {label}
    </button>
  );
}
