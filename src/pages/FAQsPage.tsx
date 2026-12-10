import { useState } from 'react';
import AppLayout from '../components/layout/AppLayout';

const SUPPORT_NUMBER = '923243633449';
const SUPPORT_MESSAGE = 'Hi! I need help with my Hostelry account.';
const supportLink = `https://wa.me/${SUPPORT_NUMBER}?text=${encodeURIComponent(SUPPORT_MESSAGE)}`;

const FAQ = [
  { q: 'How do I add a new student?', a: 'Go to Students and tap "Add Student". Pick a room and bed, set the monthly rent and join date, and save — their rent cycle starts automatically from the join date.' },
  { q: "How do I edit a student's details?", a: 'Open the student from the Students list and tap Edit (or the "⋮" menu on the table row) to update their name, room, bed, rent, or contact info.' },
  { q: 'How do I mark rent as paid?', a: 'From the Students or Finance page, use the "Mark paid" action on that student\'s row. If they\'ve only paid part of the amount, use "Collect rest" to record a partial payment instead.' },
  { q: 'How does the monthly rent due date work?', a: 'Rent is billed by calendar month, but each student\'s personal due day matches the day they joined — e.g. someone who joined on the 20th is due on the 20th every month.' },
  { q: "What happens if I change a student's rent amount?", a: 'Future months bill at the new rent. If the current month is still unpaid, it updates immediately too — only already-paid or past months keep their original amount.' },
  { q: 'What happens when a student checks out?', a: 'Marking a student as "left" keeps every past month of their rent history intact forever — it only stops new rent from being generated going forward. You can reactivate them any time.' },
  { q: 'How does staff salary work?', a: 'Each staff member has a monthly salary you mark as paid from the Staff page. You can also record advances (peshgi), which show up as a deduction against their salary.' },
  { q: 'How do I send a WhatsApp rent reminder?', a: 'On an unpaid student\'s row, tap the WhatsApp icon — it opens a pre-filled reminder message to their saved phone number.' },
  { q: 'Can I edit a room after creating it?', a: 'Yes — open the room from Rooms and update its name, floor, type, or bed count any time.' },
  { q: 'What happens if I delete a room?', a: "You can't delete a room that still has active students or guests in it — check them out or move them first. Once it's empty, deleting it is permanent." },
  { q: 'Do I need internet to use this app?', a: 'Yes — the web dashboard is connected live to your Supabase account, so you need an internet connection. (The mobile app supports offline use separately.)' },
  { q: 'Is my data backed up?', a: 'Yes — everything (students, rent, expenses, staff) lives securely in the cloud and is backed up automatically. There is nothing to export or back up manually.' },
  { q: 'I forgot my password — what do I do?', a: 'Go to More → Profile → Change Password. We\'ll email you a reset link at your registered address.' },
  { q: 'Can I use the app on more than one device?', a: 'Yes. Since your data lives in the cloud, you can log in from any phone, tablet, or computer with the same email and password — including the mobile app.' },
];

export default function FAQsPage() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <AppLayout title="Help & FAQs">
      <a
        href={supportLink}
        target="_blank"
        rel="noreferrer"
        className="bg-primary text-on-primary rounded-2xl p-md custom-shadow flex items-center gap-3.5 max-w-3xl"
      >
        <div className="w-10 h-10 rounded-full bg-success-green/20 flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-success-green" style={{ fontSize: 20 }}>chat</span>
        </div>
        <div className="flex-1">
          <p className="font-body-lg text-body-lg font-bold">Chat with us on WhatsApp</p>
          <p className="text-xs opacity-60">Get help directly, usually replies fast</p>
        </div>
        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>arrow_forward</span>
      </a>

      <div>
        <p className="font-headline-sm text-headline-sm mb-3">Frequently Asked Questions</p>
        {/* Two-column masonry on wide screens — each card avoids splitting across columns */}
        <div className="columns-1 lg:columns-2 gap-4 [column-fill:_balance]">
          {FAQ.map((item, i) => (
            <div key={item.q} className="bg-surface-card rounded-xl custom-shadow overflow-hidden mb-4 break-inside-avoid">
              <button onClick={() => setOpenIndex(openIndex === i ? null : i)} className="w-full flex items-center justify-between p-md text-left">
                <span className="text-body-sm font-bold pr-3">{item.q}</span>
                <span className="material-symbols-outlined text-outline-variant shrink-0" style={{ fontSize: 18 }}>
                  {openIndex === i ? 'expand_less' : 'expand_more'}
                </span>
              </button>
              {openIndex === i && <p className="px-md pb-md text-body-sm text-on-surface-variant">{item.a}</p>}
            </div>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}