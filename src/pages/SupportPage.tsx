import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';

const SUPPORT_NUMBER = '923243633449';
const SUPPORT_EMAIL = 'hostelryapp@gmail.com';

const whatsappLink = (message: string) => `https://wa.me/${SUPPORT_NUMBER}?text=${encodeURIComponent(message)}`;
const mailtoLink = (subject: string, body: string) =>
  `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

export default function SupportPage() {
  const navigate = useNavigate();
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');

  const canSubmit = subject.trim().length > 0 && description.trim().length > 0;

  const handleSubmit = () => {
    if (!canSubmit) return;
    window.location.href = mailtoLink(subject, description);
  };

  return (
    <AppLayout title="Support">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-lg items-start max-w-5xl">
        {/* Left — contact form */}
        <div className="bg-surface-card rounded-2xl p-lg custom-shadow space-y-4">
          <div>
            <p className="font-headline-sm text-headline-sm">Send us a message</p>
            <p className="text-body-sm text-on-surface-variant mt-0.5">We'll get back to you at your registered email.</p>
          </div>
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant uppercase tracking-wide mb-1.5">Subject</label>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Summary of your issue"
              className="w-full bg-surface border border-border-subtle rounded-lg px-4 py-3 font-body-md text-body-md focus:outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant uppercase tracking-wide mb-1.5">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Please describe your issue in detail"
              rows={7}
              className="w-full bg-surface border border-border-subtle rounded-lg px-4 py-3 font-body-md text-body-md focus:outline-none focus:border-primary resize-none"
            />
          </div>
          <button
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="w-full py-3.5 bg-primary text-on-primary rounded-full font-body-lg text-body-lg font-bold flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>mail</span>
            Submit Request
          </button>
          <p className="text-xs text-on-surface-variant text-center">Opens your email app addressed to {SUPPORT_EMAIL}.</p>
        </div>

        {/* Right — quick actions + info */}
        <div className="space-y-lg">
          <div>
            <p className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wide mb-2">Quick Actions</p>
            <div className="bg-surface-card rounded-xl custom-shadow overflow-hidden divide-y divide-border-subtle">
              <a
                href={whatsappLink('Hi! I need help with my Hostelry account.')}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3.5 p-md hover:bg-surface-container-low transition-colors"
              >
                <div className="w-10 h-10 rounded-full bg-success-green/10 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-success-green" style={{ fontSize: 20 }}>chat</span>
                </div>
                <div className="flex-1">
                  <p className="text-body-sm font-semibold">WhatsApp Support</p>
                  <p className="text-xs text-on-surface-variant">Usually replies fast</p>
                </div>
                <span className="material-symbols-outlined text-outline-variant" style={{ fontSize: 18 }}>chevron_right</span>
              </a>
              <a href={mailtoLink('Hostelry support', '')} className="flex items-center gap-3.5 p-md hover:bg-surface-container-low transition-colors">
                <div className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined" style={{ fontSize: 20 }}>mail</span>
                </div>
                <div className="flex-1">
                  <p className="text-body-sm font-semibold">Email Support</p>
                  <p className="text-xs text-on-surface-variant">{SUPPORT_EMAIL}</p>
                </div>
                <span className="material-symbols-outlined text-outline-variant" style={{ fontSize: 18 }}>chevron_right</span>
              </a>
            </div>
          </div>

          <div className="bg-primary text-on-primary rounded-2xl p-lg custom-shadow">
            <div className="w-11 h-11 rounded-full bg-white/10 flex items-center justify-center mb-3">
              <span className="material-symbols-outlined" style={{ fontSize: 22 }}>help</span>
            </div>
            <p className="font-body-lg text-body-lg font-bold mb-1">Looking for a quick answer?</p>
            <p className="text-xs opacity-60 mb-4">Most common questions — rent due dates, payments, staff, rooms — are already answered in our FAQ.</p>
            <button onClick={() => navigate('/faqs')} className="inline-flex items-center gap-1.5 text-sm font-semibold bg-white/10 hover:bg-white/20 rounded-full px-4 py-2 transition-colors">
              Browse Help & FAQs
              <span className="material-symbols-outlined" style={{ fontSize: 16 }}>arrow_forward</span>
            </button>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}