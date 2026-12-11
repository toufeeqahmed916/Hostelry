import type { ReactNode } from 'react';

// Small shared pieces for the list screens, so every page looks the same.

// Floating add button on phones, above the bottom tab bar.
export function Fab({ icon = 'add', label, onClick }: { icon?: string; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className="md:hidden fixed end-5 z-40 w-14 h-14 rounded-2xl bg-primary text-on-primary shadow-[0_10px_24px_-6px_rgb(0_0_0/0.45)] flex items-center justify-center active:scale-95 transition-transform"
      style={{ bottom: 'calc(env(safe-area-inset-bottom) + 92px)' }}
    >
      <span className="material-symbols-outlined" style={{ fontSize: 28 }}>{icon}</span>
    </button>
  );
}

// The "+ Add" button in the top bar; only on computers (phones use Fab).
export function TopAdd({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="hidden md:flex px-4 py-2.5 bg-on-chrome text-chrome rounded-lg font-label-md text-label-md items-center gap-2 whitespace-nowrap">
      <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
      {label}
    </button>
  );
}

// Filter chips with a count in each, scrolling sideways on small phones.
export function Chips<K extends string>({ options, value, onChange }: { options: { key: K; label: string; count?: number }[]; value: K; onChange: (k: K) => void }) {
  return (
    <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-md px-md md:mx-0 md:px-0">
      {options.map((o) => {
        const on = o.key === value;
        return (
          <button
            key={o.key}
            onClick={() => onChange(o.key)}
            className={`h-9 rounded-full text-body-sm font-semibold shrink-0 flex items-center gap-2 border transition-colors ${o.count === undefined ? 'px-4' : 'ps-4 pe-1.5'} ${on ? 'bg-on-surface text-surface border-on-surface' : 'bg-surface-card border-border-subtle text-on-surface-variant'}`}
          >
            {o.label}
            {o.count !== undefined && (
              <span className={`min-w-[24px] h-6 px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center ${on ? 'bg-surface/20' : 'bg-surface-container'}`}>{o.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// Segmented switch (2 to 4 options) used for tabs inside a page.
export function Segmented<K extends string>({ options, value, onChange }: { options: { key: K; label: string; icon?: string }[]; value: K; onChange: (k: K) => void }) {
  return (
    <div className="bg-surface-container rounded-full p-1 grid gap-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }} role="tablist">
      {options.map((o) => (
        <button
          key={o.key}
          role="tab"
          aria-selected={o.key === value}
          onClick={() => onChange(o.key)}
          className={`rounded-full py-2 px-2 text-xs md:text-body-sm font-semibold flex items-center justify-center gap-1.5 min-w-0 transition-all ${o.key === value ? 'bg-surface-card shadow-sm text-on-surface' : 'text-on-surface-variant'}`}
        >
          {o.icon && <span className="material-symbols-outlined" style={{ fontSize: 17 }}>{o.icon}</span>}
          <span className="truncate">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

// Dark summary card with a big number on the left side and small boxes below.
export function HeroCard({ tone = 'from-zinc-900 to-zinc-700', children }: { tone?: string; children: ReactNode }) {
  return (
    <section className={`rounded-3xl bg-gradient-to-br ${tone} text-white p-md md:p-lg custom-shadow-lg relative overflow-hidden animate-[fadeUp_.3s_ease-out]`}>
      <div className="absolute -top-16 -end-16 w-48 h-48 rounded-full bg-white/5" aria-hidden />
      <div className="relative">{children}</div>
    </section>
  );
}

export function HeroTile({ icon, value, label, tone = 'text-white' }: { icon: string; value: ReactNode; label: string; tone?: string }) {
  return (
    <div className="rounded-2xl bg-white/10 px-2.5 py-2.5 min-w-0">
      <span className={`material-symbols-outlined ${tone}`} style={{ fontSize: 18 }}>{icon}</span>
      <p className="font-bold text-[12px] min-[400px]:text-body-sm truncate mt-0.5">{value}</p>
      <p className="text-[11px] opacity-75 truncate">{label}</p>
    </div>
  );
}

// White card that holds a list with lines between rows.
export function ListCard({ children, title, action }: { children: ReactNode; title?: string; action?: ReactNode }) {
  return (
    <section className="bg-surface-card rounded-3xl custom-shadow overflow-hidden">
      {title && (
        <div className="flex items-center justify-between gap-2 px-md pt-md pb-1">
          <h3 className="font-headline-sm text-headline-sm">{title}</h3>
          {action}
        </div>
      )}
      <div className="divide-y divide-border-subtle">{children}</div>
    </section>
  );
}

// Back button + title row at the top of a detail page (inside the hero card).
export function BackRow({ onBack, label, children }: { onBack: () => void; label: string; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <button onClick={onBack} aria-label={label} className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center">
        <span className="material-symbols-outlined rtl-flip" style={{ fontSize: 20 }}>arrow_back</span>
      </button>
      <span className="flex-1" />
      {children}
    </div>
  );
}

export const heroIconBtn = 'w-10 h-10 rounded-full bg-white/15 flex items-center justify-center active:scale-95 transition-transform';
