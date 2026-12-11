import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import { useOwnerProfile } from '../../hooks/useOwnerProfile';
import { getAllStudents } from '../../lib/tenants';
import { getAllPayments } from '../../lib/payments';
import { getAllGuests } from '../../lib/guests';
import { getAllRooms } from '../../lib/rooms';
import { buildMorningSummary, type MorningSummary } from '../../domain/growth';
import type { DueItem } from '../../domain/collection';
import { formatDate, formatPKR } from '../../utils/format';
import { openWhatsAppText } from '../growth/shareImage';

const MAX_NAMES = 8;

// Today's summary as a WhatsApp message (the owner picks the chat:
// themselves, a partner or the warden). Plain text, works on any phone.
export const morningMessage = (s: MorningSummary, hostel: string, t: (k: string, o?: Record<string, unknown>) => string): string => {
  const list = (items: DueItem[], withDays: boolean) => {
    const shown = items.slice(0, MAX_NAMES).map((i) =>
      withDays
        ? t('growth.summary.lateItem', { name: i.student.name, amount: formatPKR(i.outstanding), count: i.days })
        : t('growth.summary.item', { name: i.student.name, amount: formatPKR(i.outstanding) })
    );
    if (items.length > MAX_NAMES) shown.push(t('growth.summary.more', { count: items.length - MAX_NAMES }));
    return shown.map((x) => `  • ${x}`).join('\n');
  };
  const lines = [
    `*${t('growth.summary.title', { hostel, date: formatDate(new Date()) })}*`,
    '',
    t('growth.summary.collected', { amount: formatPKR(s.collectedThisMonth) }),
    t('growth.summary.pending', { amount: formatPKR(s.pendingThisMonth) }),
    '',
  ];
  if (s.dues.today.length) lines.push(t('growth.summary.dueToday', { count: s.dues.today.length, amount: formatPKR(s.dues.todayTotal) }), list(s.dues.today, false), '');
  if (s.dues.overdue.length) lines.push(t('growth.summary.late', { count: s.dues.overdue.length, amount: formatPKR(s.dues.overdueTotal) }), list(s.dues.overdue, true), '');
  if (!s.dues.today.length && !s.dues.overdue.length) lines.push(t('growth.summary.noneDue'), '');
  lines.push(t('growth.summary.beds', { free: s.freeBeds, total: s.totalBeds }));
  if (s.guestsLeavingToday.length) lines.push(t('growth.summary.guestsLeaving', { names: s.guestsLeavingToday.map((g) => g.name).join(', ') }));
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
};

// Three tools on the home screen: today's summary to WhatsApp, the vacancy card, the health card.
export default function GrowthTools() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { hostel } = useAuth();
  const { hostelName } = useOwnerProfile();
  const hostelId = hostel!.id;
  const students = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) }).data ?? [];
  const payments = useQuery({ queryKey: ['payments-all', hostelId], queryFn: () => getAllPayments(hostelId) }).data ?? [];
  const guests = useQuery({ queryKey: ['guests', hostelId], queryFn: () => getAllGuests(hostelId) }).data ?? [];
  const rooms = useQuery({ queryKey: ['rooms', hostelId], queryFn: () => getAllRooms(hostelId) }).data ?? [];

  const sendSummary = () => {
    const s = buildMorningSummary({ students, payments, guests, rooms, expenses: [], deposits: [] });
    openWhatsAppText(morningMessage(s, hostelName || hostel?.name || '', t));
  };

  const tools = [
    { key: 'summary', icon: 'wb_sunny', tone: 'from-emerald-400 to-green-600', title: t('growth.tools.summary'), sub: t('growth.tools.summarySub'), onClick: sendSummary },
    { key: 'vacancy', icon: 'campaign', tone: 'from-sky-400 to-blue-600', title: t('growth.tools.vacancy'), sub: t('growth.tools.vacancySub'), onClick: () => navigate('/vacancy') },
    { key: 'health', icon: 'monitor_heart', tone: 'from-rose-400 to-pink-600', title: t('growth.tools.health'), sub: t('growth.tools.healthSub'), onClick: () => navigate('/reports/health') },
  ];

  return (
    <section className="grid grid-cols-3 gap-2">
      {tools.map((x) => (
        <button key={x.key} onClick={x.onClick} className="bg-surface-card rounded-2xl custom-shadow p-2.5 text-start active:scale-[0.97] transition-transform min-w-0">
          <span className={`w-9 h-9 rounded-xl bg-gradient-to-br ${x.tone} text-white flex items-center justify-center`}>
            <span className="material-symbols-outlined" style={{ fontSize: 19 }}>{x.icon}</span>
          </span>
          <span className="block text-[12px] font-bold mt-1.5 leading-tight">{x.title}</span>
          <span className="block text-[10.5px] text-on-surface-variant leading-tight mt-0.5 line-clamp-2">{x.sub}</span>
        </button>
      ))}
    </section>
  );
}
