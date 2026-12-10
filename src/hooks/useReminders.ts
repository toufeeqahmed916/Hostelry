import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { useBrand } from '../contexts/BrandContext';
import { useOwnerProfile } from './useOwnerProfile';
import { getCollectionSettings } from '../lib/organization';
import { currentLanguage } from '../i18n';
import { buildReminder, type ReminderLang } from '../domain/reminders';
import { daysOverdue, getDueDate } from '../domain/rentCycle';
import { buildWhatsAppLink } from '../utils/whatsapp';
import type { Student } from '../types';

// The organization's payment accounts + reminder templates (cached).
export function useCollectionSettings() {
  const { hostel } = useAuth();
  const orgId = hostel?.organizationId ?? null;
  return useQuery({
    queryKey: ['collection-settings', orgId],
    queryFn: () => getCollectionSettings(orgId),
    staleTime: 5 * 60_000,
  });
}

export interface ReminderArgs {
  student: Pick<Student, 'name' | 'phone' | 'joinDate' | 'reminderLanguage'>;
  amount: number;
  month: number;
  year: number;
}

// Returns a function that builds the WhatsApp reminder text / link for a
// tenant, in the tenant's reminder language (or the owner's app language),
// with the owner's payment accounts and own template.
export function useReminders() {
  const settings = useCollectionSettings();
  const { hostelName } = useOwnerProfile();
  const { brand } = useBrand();
  // Signed with the hostel's own app name once it has branding.
  const signature = (brand.slug || brand.logoUrl ? brand.name : hostelName) || 'Hostel';

  const message = ({ student, amount, month, year }: ReminderArgs): string => {
    const lang: ReminderLang = student.reminderLanguage ?? currentLanguage();
    return buildReminder({
      lang,
      name: student.name,
      hostel: signature,
      amount,
      month,
      year,
      days: daysOverdue(student.joinDate, month, year),
      dueDate: getDueDate(student.joinDate, month, year),
      accounts: settings.data?.accounts,
      templates: settings.data?.templates,
    });
  };

  const link = (args: ReminderArgs): string | null => buildWhatsAppLink(args.student.phone, message(args));

  return { message, link, settings };
}
