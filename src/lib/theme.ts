// Light / dark mode and the client's brand colour, applied by changing the
// CSS variables in src/styles/tokens.css. Nothing here talks to the database.

export type ThemePref = 'light' | 'dark' | 'system';
const THEME_KEY = 'hostelry_theme';

const media = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null);

export const getThemePref = (): ThemePref => {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === 'light' || v === 'dark' || v === 'system' ? v : 'light';
  } catch {
    return 'light';
  }
};

export const isDarkActive = (pref: ThemePref = getThemePref()) => pref === 'dark' || (pref === 'system' && !!media()?.matches);

const setMetaThemeColor = () => {
  const chrome = getComputedStyle(document.documentElement).getPropertyValue('--c-chrome').trim();
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  meta.content = chrome ? `rgb(${chrome.split(' ').join(',')})` : '#000000';
};

export const applyTheme = (pref: ThemePref = getThemePref()) => {
  document.documentElement.classList.toggle('dark', isDarkActive(pref));
  setMetaThemeColor();
};

export const setThemePref = (pref: ThemePref) => {
  try {
    localStorage.setItem(THEME_KEY, pref);
  } catch {
    /* ignore */
  }
  applyTheme(pref);
};

// Follow the phone's setting live when "system" is chosen.
export const watchSystemTheme = () => {
  media()?.addEventListener?.('change', () => {
    if (getThemePref() === 'system') applyTheme('system');
  });
};

// ---------- Brand colour (Phase 6 fills this from the organization) ----------

const hexToRgb = (hex: string): [number, number, number] | null => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

// Relative luminance (WCAG), used to pick white or black text on the brand colour.
export const luminance = ([r, g, b]: [number, number, number]) => {
  const ch = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
};

export const textOn = (rgb: [number, number, number]): [number, number, number] =>
  luminance(rgb) > 0.4 ? [27, 28, 28] : [255, 255, 255];

const BRAND_VARS = ['--c-primary', '--c-on-primary', '--c-chrome', '--c-on-chrome'];

// Sets the brand colour for buttons, highlights and the top/side bars in both
// light and dark mode. Pass null to go back to the Hostelry black.
export const applyBrandColor = (hex: string | null | undefined) => {
  const root = document.documentElement.style;
  const rgb = hex ? hexToRgb(hex) : null;
  if (!rgb) {
    BRAND_VARS.forEach((v) => root.removeProperty(v));
  } else {
    const on = textOn(rgb).join(' ');
    root.setProperty('--c-primary', rgb.join(' '));
    root.setProperty('--c-on-primary', on);
    root.setProperty('--c-chrome', rgb.join(' '));
    root.setProperty('--c-on-chrome', on);
  }
  setMetaThemeColor();
};
