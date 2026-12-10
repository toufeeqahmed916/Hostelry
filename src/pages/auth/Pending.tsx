import { Trans, useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';

export default function Pending() {
  const { hostel, signOut } = useAuth();
  const { t } = useTranslation();

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-sm">
      <div className="w-full max-w-sm text-center bg-surface-card rounded-xl p-lg custom-shadow">
        <span className="material-symbols-outlined text-primary" style={{ fontSize: 48 }}>
          hourglass_top
        </span>
        <h2 className="font-headline-sm text-headline-sm mt-3">{t('pending.title')}</h2>
        <p className="text-body-sm text-on-surface-variant mt-2">
          <Trans
            i18nKey="pending.body"
            values={{ name: hostel?.ownerName ?? '', hostel: hostel?.name ?? '' }}
            components={{ b: <span className="font-semibold text-on-surface" /> }}
          />
        </p>
        <button
          onClick={signOut}
          className="mt-lg px-6 py-3 bg-surface-container rounded-full font-label-md text-label-md text-on-surface"
        >
          {t('profile.logOut')}
        </button>
      </div>
    </div>
  );
}
