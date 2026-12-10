import { ReactNode } from 'react';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import MobileNav from './MobileNav';

export default function AppLayout({
  title,
  actions,
  search,
  onSearchChange,
  searchPlaceholder,
  children,
}: {
  title: string;
  actions?: ReactNode;
  search?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background text-on-background">
      <Sidebar />
      <main className="md:ml-64 min-h-screen">
        <Topbar title={title} actions={actions} search={search} onSearchChange={onSearchChange} searchPlaceholder={searchPlaceholder} />
        <div className="mt-16 p-md md:p-lg space-y-lg max-w-7xl mx-auto pb-28 md:pb-lg">{children}</div>
      </main>
      <MobileNav />
    </div>
  );
}