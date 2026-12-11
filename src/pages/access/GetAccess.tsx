import { useEffect, useRef, useState, type ComponentType } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import HostelryLogo from '../../components/brand/HostelryLogo';
import LanguageToggle from '../../components/LanguageToggle';
import { getPlatformSettings } from '../../lib/access';
import { WhatsAppIcon } from './AccessShell';
import { BrandArt, DuesArt, HisaabArt, ReceiptArt, RoomsArt } from './ShowcaseArt';

const SLIDES: { key: string; Art: ComponentType }[] = [
  { key: 'dues', Art: DuesArt },
  { key: 'receipts', Art: ReceiptArt },
  { key: 'rooms', Art: RoomsArt },
  { key: 'hisaab', Art: HisaabArt },
  { key: 'brand', Art: BrandArt },
];
const EVERY_MS = 3000;

// "Get access": a short tour of what Hostelry does, then one button to ask on
// WhatsApp. No prices here: plans and payment are agreed on WhatsApp, then the
// admin adds the client (/admin -> Add client).
export default function GetAccess() {
  const { t, i18n } = useTranslation();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const settings = useQuery({ queryKey: ['platform-settings'], queryFn: getPlatformSettings, staleTime: 10 * 60_000 });
  const whatsapp = settings.data?.salesWhatsapp ?? null;
  const rtl = i18n.dir() === 'rtl';
  const reduceMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // Next slide every 3 seconds, back to the first after the last.
  useEffect(() => {
    if (paused || reduceMotion) return;
    const id = window.setTimeout(() => setIndex((i) => (i + 1) % SLIDES.length), EVERY_MS);
    return () => window.clearTimeout(id);
  }, [index, paused, reduceMotion]);

  const go = (i: number) => setIndex((i + SLIDES.length) % SLIDES.length);
  const onTouchEnd = (x: number) => {
    if (touchX.current === null) return;
    const dx = x - touchX.current;
    touchX.current = null;
    setPaused(false);
    if (Math.abs(dx) < 40) return;
    const forward = rtl ? dx > 0 : dx < 0;
    go(index + (forward ? 1 : -1));
  };

  const message = encodeURIComponent(t('access.whatsappMessage'));
  const waLink = whatsapp ? `https://wa.me/${whatsapp}?text=${message}` : `https://wa.me/?text=${message}`;

  return (
    <div className="min-h-[100dvh] bg-background flex flex-col">
      <header className="max-w-md w-full mx-auto h-16 px-md flex items-center justify-between pt-[env(safe-area-inset-top)]">
        <span className="flex items-center gap-2">
          <HostelryLogo className="w-9 h-9 text-on-surface" />
          <span className="font-bold text-body-lg">Hostelry</span>
        </span>
        <LanguageToggle className="bg-surface-card text-on-surface custom-shadow" />
      </header>

      <main className="flex-1 w-full max-w-md mx-auto flex flex-col justify-center px-md">
        <div
          className="overflow-hidden -mx-md"
          onTouchStart={(e) => { touchX.current = e.touches[0].clientX; setPaused(true); }}
          onTouchEnd={(e) => onTouchEnd(e.changedTouches[0].clientX)}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          aria-roledescription="carousel"
        >
          <div
            className="flex transition-transform duration-700 ease-[cubic-bezier(.22,1,.36,1)]"
            style={{ transform: `translateX(${(rtl ? 1 : -1) * index * 100}%)` }}
          >
            {SLIDES.map(({ key, Art }, i) => (
              <section key={key} className="w-full shrink-0 px-md" aria-hidden={i !== index} aria-roledescription="slide">
                <div className="h-[min(340px,44dvh)]">
                  <Art />
                </div>
                <h1 className="font-headline-md text-headline-md leading-tight text-center mt-6">{t(`showcase.${key}.title`)}</h1>
                <p className="text-body-md text-on-surface-variant text-center mt-2 max-w-xs mx-auto">{t(`showcase.${key}.text`)}</p>
              </section>
            ))}
          </div>
        </div>

        <div className="flex justify-center gap-1.5 mt-5" role="tablist">
          {SLIDES.map(({ key }, i) => (
            <button
              key={key}
              role="tab"
              aria-selected={i === index}
              aria-label={t(`showcase.${key}.title`)}
              onClick={() => go(i)}
              className={`h-2 rounded-full transition-all duration-300 ${i === index ? 'w-7 bg-on-surface' : 'w-2 bg-outline-variant'}`}
            />
          ))}
        </div>
      </main>

      <footer className="max-w-md w-full mx-auto px-md pt-6 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <a
          href={waLink}
          target="_blank"
          rel="noreferrer"
          className="w-full h-14 rounded-full bg-[#25D366] text-white font-bold text-body-lg flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition-transform"
        >
          <WhatsAppIcon size={20} />
          {t('showcase.cta')}
        </a>
        <p className="text-center text-body-sm text-on-surface-variant mt-4">
          {t('showcase.haveAccount')}{' '}
          <Link to="/login" className="font-bold text-on-surface">{t('showcase.signIn')}</Link>
        </p>
      </footer>
    </div>
  );
}
