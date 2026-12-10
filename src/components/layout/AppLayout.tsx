import { ReactNode, useEffect } from 'react';
import { pageTitle } from '../../lib/brandDocument';
import { useBrand } from '../../contexts/BrandContext';
import Sidebar from './Sidebar';
import Topbar, { SearchBox } from './Topbar';
import { useTranslation } from 'react-i18next';
import MobileNav from './MobileNav';
import PlanBanner from '../PlanBanner';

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
  const { t } = useTranslation();
  const { brand } = useBrand();
  // Tab title: "Tenants | Al-Hamd Hostel"
  useEffect(() => pageTitle(title), [title, brand.name]);
  return (
    <div className="min-h-screen bg-background text-on-background">
      <Sidebar />
      <main className="md:ms-64 min-h-screen">
        <Topbar title={title} actions={actions} search={search} onSearchChange={onSearchChange} searchPlaceholder={searchPlaceholder} />
        <div className="mt-16 p-md md:p-lg space-y-lg max-w-7xl mx-auto pb-28 md:pb-lg">
          {onSearchChange && (
            <div className="md:hidden">
              <SearchBox value={search ?? ''} onChange={onSearchChange} placeholder={searchPlaceholder ?? t('common.search')} />
            </div>
          )}
          <PlanBanner />
          {children}
        </div>
      </main>
      <MobileNav />
    </div>
  );
}