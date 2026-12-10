import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

// Re-draws the whole app when the language changes, so every amount, date and
// month name (formatted outside React) switches too, not just t() texts.
// Saved data is cached by React Query, so nothing is downloaded again.
export default function LanguageRoot({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  return <div key={i18n.language} className="contents">{children}</div>;
}
