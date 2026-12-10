// Icon and colour for each expense category, used in the list and the add form.
const LOOK: Record<string, { icon: string; tone: string }> = {
  'Building Rent': { icon: 'apartment', tone: 'bg-violet-500/10 text-violet-600' },
  Electricity: { icon: 'bolt', tone: 'bg-amber-500/10 text-amber-600' },
  Water: { icon: 'water_drop', tone: 'bg-sky-500/10 text-sky-600' },
  Gas: { icon: 'local_fire_department', tone: 'bg-orange-500/10 text-orange-600' },
  'Staff Salary': { icon: 'badge', tone: 'bg-emerald-500/10 text-emerald-600' },
  Repair: { icon: 'build', tone: 'bg-rose-500/10 text-rose-600' },
  Internet: { icon: 'wifi', tone: 'bg-indigo-500/10 text-indigo-600' },
};
const OTHER = { icon: 'receipt_long', tone: 'bg-zinc-500/10 text-zinc-600' };

export const categoryLook = (category: string) => LOOK[category] ?? OTHER;
