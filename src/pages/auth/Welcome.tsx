import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { saveOwner } from '../../lib/settings';
import { PhoneInput } from '../../components/ui/inputs';
import { friendlyError, toast } from '../../components/ui/toast';
import { formatPhone, normalizePhone, validatePhone } from '../../domain/validation';

// One-time onboarding — matches the mobile app exactly: collects the
// owner's name, hostel name, and phone into `app_settings` (shared
// with mobile), so whichever app someone opens first is where they
// fill this in, and the other picks it up automatically. If a user
// already onboarded on mobile, this screen is skipped entirely (see
// the isOnboardingDone() gate in App.tsx).
export default function Welcome() {
  const { hostel, refreshHostel } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: hostel?.ownerName ?? '', hostelName: hostel?.name ?? '', phone: formatPhone(hostel?.phone) });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hostel) return;
    if (!form.name.trim() || !form.hostelName.trim()) {
      setError('Please fill in your name and hostel name.');
      return;
    }
    const phoneError = validatePhone(form.phone);
    if (phoneError) {
      setError(phoneError);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await saveOwner(hostel.id, { name: form.name.trim(), hostelName: form.hostelName.trim(), phone: normalizePhone(form.phone) });
      toast.success('All set! Welcome to Hostelry');
      await refreshHostel();
      navigate('/');
    } catch (e: any) {
      setError(friendlyError(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-sm">
      <div className="w-full max-w-md bg-surface-card rounded-3xl p-lg custom-shadow">
        <div className="text-center mb-6">
          <div className="w-16 h-16 rounded-2xl bg-primary text-on-primary flex items-center justify-center mx-auto mb-4">
            <span className="material-symbols-outlined" style={{ fontSize: 28 }}>waving_hand</span>
          </div>
          <h1 className="font-headline-md text-headline-md mb-1">Welcome to Hostelry!</h1>
          <p className="text-body-sm text-on-surface-variant">Let's get your hostel set up — this only takes a moment.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <p className="text-body-sm text-error bg-error-container/40 px-3 py-2 rounded-lg">{error}</p>}

          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1.5">Your name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Ahmed Khan"
              className="w-full px-4 py-3 bg-surface-card border border-border-subtle rounded-lg focus:outline-none focus:border-primary font-body-md text-body-md"
            />
          </div>
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1.5">Hostel name</label>
            <input
              required
              value={form.hostelName}
              onChange={(e) => setForm({ ...form, hostelName: e.target.value })}
              placeholder="e.g. Al-Madina Boys Hostel"
              className="w-full px-4 py-3 bg-surface-card border border-border-subtle rounded-lg focus:outline-none focus:border-primary font-body-md text-body-md"
            />
          </div>
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1.5">Phone (optional)</label>
            <PhoneInput value={form.phone} onChange={(phone) => setForm({ ...form, phone })} />
          </div>

          <button type="submit" disabled={loading} className="w-full py-3.5 bg-primary text-on-primary rounded-full font-label-md text-label-md disabled:opacity-60 mt-2">
            {loading ? 'Setting up…' : 'Get Started'}
          </button>
        </form>
      </div>
    </div>
  );
}
