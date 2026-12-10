import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';

// Pick which hostel to work on. Only shown to owners with more than one.
export default function HostelSwitcher({ tone = 'chrome' }: { tone?: 'chrome' | 'surface' }) {
  const { t } = useTranslation();
  const { hostel, hostels, switchHostel } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const usable = hostels.filter((h) => h.status === 'active');
  if (usable.length < 2 || !hostel) return null;

  const chrome = tone === 'chrome';
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={t('hostels.switch')}
        className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-start text-body-sm font-semibold ${
          chrome ? 'bg-on-chrome/10 text-on-chrome hover:bg-on-chrome/15' : 'bg-surface-card custom-shadow text-on-surface'
        }`}
      >
        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>apartment</span>
        <span className="flex-1 truncate">{hostel.name}</span>
        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>unfold_more</span>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-[60]" onClick={() => setOpen(false)} />
          <ul role="listbox" className="absolute z-[61] mt-1 w-full min-w-[220px] bg-surface-card text-on-surface rounded-xl custom-shadow border border-border-subtle py-1 max-h-72 overflow-y-auto">
            {usable.map((h) => (
              <li key={h.id} role="option" aria-selected={h.id === hostel.id}>
                <button
                  onClick={() => { switchHostel(h.id); setOpen(false); navigate('/'); }}
                  className="w-full flex items-center gap-2 px-3 py-2.5 text-start hover:bg-surface-container-low"
                >
                  <span className="flex-1 min-w-0">
                    <span className="block text-body-sm font-semibold truncate">{h.name}</span>
                    {h.city && <span className="block text-xs text-on-surface-variant truncate">{h.city}</span>}
                  </span>
                  {h.id === hostel.id && <span className="material-symbols-outlined text-primary" style={{ fontSize: 18 }}>check</span>}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
