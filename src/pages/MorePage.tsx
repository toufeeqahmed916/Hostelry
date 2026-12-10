import { useNavigate } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';
import { useOwnerProfile } from '../hooks/useOwnerProfile';

const items = [
  { to: '/reports', icon: 'bar_chart', label: 'Reports', desc: 'Revenue, occupancy & trends' },
  { to: '/history', icon: 'history', label: 'History', desc: 'Full activity log' },
  { to: '/profile', icon: 'person', label: 'Profile', desc: 'Your account & hostel details' },
  { to: '/support', icon: 'support_agent', label: 'Support', desc: 'Contact us with an issue' },
  { to: '/faqs', icon: 'help', label: 'Help & FAQs', desc: 'Common questions answered' },
];

export default function MorePage() {
  const navigate = useNavigate();
  const { ownerName, hostelName } = useOwnerProfile();

  return (
    <AppLayout title="More">
      <button
        onClick={() => navigate('/profile')}
        className="w-full bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3.5 text-left max-w-lg"
      >
        <div className="w-12 h-12 rounded-full bg-on-surface text-surface flex items-center justify-center font-bold text-lg shrink-0">
          {ownerName?.[0]?.toUpperCase() ?? 'H'}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-body-lg text-body-lg truncate">{ownerName || 'Admin'}</p>
          <p className="text-xs text-on-surface-variant truncate">{hostelName || 'Hostelry'}</p>
        </div>
        <span className="material-symbols-outlined text-outline-variant" style={{ fontSize: 18 }}>chevron_right</span>
      </button>

      <div className="bg-surface-card rounded-xl custom-shadow overflow-hidden max-w-lg divide-y divide-border-subtle">
        {items.map((item) => (
          <button
            key={item.to}
            onClick={() => navigate(item.to)}
            className="w-full flex items-center gap-3.5 p-md text-left hover:bg-surface-container-low transition-colors"
          >
            <div className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>{item.icon}</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-body-sm font-semibold">{item.label}</p>
              <p className="text-xs text-on-surface-variant">{item.desc}</p>
            </div>
            <span className="material-symbols-outlined text-outline-variant shrink-0" style={{ fontSize: 18 }}>chevron_right</span>
          </button>
        ))}
      </div>
    </AppLayout>
  );
}