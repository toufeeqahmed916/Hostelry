import { ReactNode } from 'react';

export function Field({
  label, children,
}: { label: string; children: ReactNode }) {
  return (
    <div className="mb-3">
      <label className="block font-label-md text-label-md text-on-surface-variant mb-1">{label}</label>
      {children}
    </div>
  );
}

export const inputClass =
  'w-full px-4 py-2.5 bg-surface-card border border-border-subtle rounded-lg focus:outline-none focus:border-primary font-body-md text-body-md';

export function StatCard({
  label, value, icon, accent = 'text-on-surface',
}: { label: string; value: string; icon: string; accent?: string }) {
  return (
    <div className="bg-surface-card rounded-xl p-md custom-shadow flex-1 min-w-[160px]">
      <div className="flex items-center justify-between mb-2">
        <span className="font-label-md text-label-md text-on-surface-variant uppercase">{label}</span>
        <span className={`material-symbols-outlined ${accent}`}>{icon}</span>
      </div>
      <p className="font-currency-display text-currency-display">{value}</p>
    </div>
  );
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'success' | 'error' | 'amber' | 'neutral' }) {
  const toneClasses = {
    success: 'bg-success-green/10 text-success-green',
    error: 'bg-error-red/10 text-error-red',
    amber: 'bg-pending-amber/10 text-pending-amber',
    neutral: 'bg-surface-container text-on-surface-variant',
  }[tone];
  return <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${toneClasses}`}>{children}</span>;
}
