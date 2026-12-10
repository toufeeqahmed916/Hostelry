import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { friendlyAuthError } from '../../contexts/AuthContext';

// Pre-filled message for the "Chat on WhatsApp" purchase CTA.
const SALES_WHATSAPP_NUMBER = '923243633449'; // 03243633449 in international format
const SALES_MESSAGE = "Hi! I'm interested in buying Hostelry for my hostel. Can you tell me more about pricing and how to get started?";
const salesWhatsAppLink = `https://wa.me/${SALES_WHATSAPP_NUMBER}?text=${encodeURIComponent(SALES_MESSAGE)}`;

function HostelryMark() {
  return (
    <svg viewBox="0 0 48 48" className="w-10 h-10" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M24 6L44 22H38V40H10V22H4L24 6Z" stroke="black" strokeWidth="3.5" strokeLinejoin="round" fill="none" />
      <path d="M18 30a6 6 0 1 0 8.49-8.49A6 6 0 0 1 18 30Z" fill="black" />
    </svg>
  );
}

export default function Login() {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email: identifier.trim(), password });
    setLoading(false);
    if (error) {
      setError(friendlyAuthError(error.message));
      return;
    }
    navigate('/');
  };

  // Matches the mobile app: sends a real password-reset email via
  // Supabase, using the same email_exists check so a mistyped email
  // gets an honest "no account found" instead of a fake "check your
  // inbox" message.
  const handleForgot = async () => {
    if (!identifier.trim()) {
      setError('Type your email above first, then tap "Forgot?" again.');
      return;
    }
    if (!window.confirm(`Send a password reset link to ${identifier.trim()}?`)) return;
    setSendingReset(true);
    setError(null);
    setInfo(null);
    const trimmed = identifier.trim();
    const { data: exists, error: checkError } = await supabase.rpc('email_exists', { check_email: trimmed });
    let resetError: string | null = null;
    if (checkError || exists) {
      const { error } = await supabase.auth.resetPasswordForEmail(trimmed);
      resetError = error ? friendlyAuthError(error.message) : null;
    } else {
      resetError = 'No account found with this email.';
    }
    setSendingReset(false);
    if (resetError) setError(resetError);
    else setInfo('Check your email — we sent a password reset link.');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-sm py-lg">
      <main className="w-full max-w-[440px] flex flex-col items-center">
        {/* Logo */}
        <div className="mb-lg flex flex-col items-center">
          <div className="w-20 h-20 rounded-2xl bg-surface-card custom-shadow flex items-center justify-center mb-4">
            <HostelryMark />
          </div>
          <h1 className="font-display-lg text-display-lg text-primary text-center">Hostelry</h1>
          <p className="font-body-md text-body-md text-secondary text-center mt-2">Manage your hostel with ease</p>
        </div>

        {/* Login card */}
        <div className="bg-surface-card w-full rounded-2xl p-lg custom-shadow border border-border-subtle">
          <form className="space-y-md" onSubmit={handleSubmit}>
            {error && <p className="text-body-sm text-error bg-error-container/40 px-3 py-2.5 rounded-xl">{error}</p>}
            {info && <p className="text-body-sm text-success-green bg-success-green/10 px-3 py-2.5 rounded-xl">{info}</p>}

            <div className="space-y-xs">
              <label className="font-label-md text-label-md text-on-surface-variant px-1" htmlFor="identifier">
                EMAIL
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-secondary">
                  <span className="material-symbols-outlined">person</span>
                </div>
                <input
                  id="identifier"
                  name="identifier"
                  type="email"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Enter your registered email"
                  className="w-full bg-surface-card border border-border-subtle rounded-lg py-4 pl-12 pr-4 font-body-md text-body-md text-on-surface focus:outline-none focus:border-primary transition-all"
                />
              </div>
            </div>

            <div className="space-y-xs">
              <div className="flex justify-between items-center px-1">
                <label className="font-label-md text-label-md text-on-surface-variant" htmlFor="password">
                  PASSWORD
                </label>
                <button type="button" onClick={handleForgot} disabled={sendingReset} className="font-label-md text-label-md text-primary hover:underline disabled:opacity-60">
                  {sendingReset ? 'SENDING…' : 'FORGOT?'}
                </button>
              </div>
              <div className="relative group">
                <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-secondary">
                  <span className="material-symbols-outlined">lock</span>
                </div>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-surface-card border border-border-subtle rounded-lg py-4 pl-12 pr-12 font-body-md text-body-md text-on-surface focus:outline-none focus:border-primary transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute inset-y-0 right-4 flex items-center text-secondary hover:text-primary transition-colors"
                >
                  <span className="material-symbols-outlined">{showPassword ? 'visibility_off' : 'visibility'}</span>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary text-on-primary rounded-full py-4 font-body-lg text-body-lg font-bold hover:opacity-90 active:scale-[0.98] transition-all duration-200 mt-2 disabled:opacity-60"
            >
              {loading ? 'Authenticating…' : 'Login to Dashboard'}
            </button>
          </form>
        </div>

        {/* Footer: no self-signup — direct people to buy via WhatsApp */}
        <div className="mt-lg text-center space-y-md w-full">
          <p className="font-body-sm text-body-sm text-on-surface-variant">Don't have an account? Buy yours now.</p>
          <a
            href={salesWhatsAppLink}
            target="_blank"
            rel="noreferrer"
            className="w-full border border-primary text-primary rounded-full py-4 font-body-lg text-body-lg font-bold flex items-center justify-center gap-3 hover:bg-surface-container-low transition-colors active:scale-[0.98] duration-200"
          >
            <span className="material-symbols-outlined">chat_bubble</span>
            Chat on WhatsApp
          </a>
        </div>
      </main>
    </div>
  );
}
