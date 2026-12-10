/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      // === Hostelry Core palette (see stitch_hostelry_desktop_dashboard/hostelry_core/DESIGN.md) ===
      // Token NAMES are unchanged from before so every existing className in every
      // page picks up the new palette automatically — only the values changed.
      colors: {
        background: '#F1EDEC', // App Bone — global nav / page canvas
        'on-background': '#1b1c1c',
        surface: '#fbf9f8',
        'surface-dim': '#dbdad9',
        'surface-bright': '#fbf9f8',
        'surface-card': '#FDF8F8', // Paper — cards, modals, inputs
        'surface-container-lowest': '#ffffff',
        'surface-container-low': '#f5f3f3',
        'surface-container': '#efeded',
        'surface-container-high': '#e9e8e7',
        'surface-container-highest': '#e4e2e2',
        'on-surface': '#1b1c1c',
        'on-surface-variant': '#464742',
        'inverse-surface': '#303030',
        'inverse-on-surface': '#f2f0f0',
        outline: '#777771',
        'outline-variant': '#c7c7bf',
        'border-subtle': '#E5E2E1',
        primary: '#1c1c1c',
        'on-primary': '#FDF8F8',
        'primary-container': '#F1EDEC',
        'on-primary-container': '#6d6b6a',
        'inverse-primary': '#c9c6c5',
        secondary: '#605e5e',
        'on-secondary': '#ffffff',
        'secondary-container': '#e6e1e1',
        'on-secondary-container': '#666464',
        error: '#ba1a1a',
        'on-error': '#ffffff',
        'error-container': '#ffdad6',
        'on-error-container': '#93000a',
        'success-green': '#10B981',
        'error-red': '#EF4444',
        'pending-amber': '#F59E0B',
      },
      borderRadius: {
        DEFAULT: '0.5rem',
        lg: '10px',
        xl: '18px',
        '2xl': '20px',
        '3xl': '24px',
        full: '9999px',
      },
      spacing: {
        xs: '8px',
        sm: '16px',
        md: '18px',
        lg: '32px',
        xl: '48px',
        'card-gap': '16px',
        'container-margin': '24px',
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      },
      fontSize: {
        'display-lg': ['30px', { lineHeight: '36px', letterSpacing: '-0.02em', fontWeight: '600' }],
        'headline-md': ['24px', { lineHeight: '32px', letterSpacing: '-0.01em', fontWeight: '600' }],
        'headline-sm': ['16px', { lineHeight: '24px', fontWeight: '600' }],
        'body-lg': ['14px', { lineHeight: '20px', fontWeight: '500' }],
        'body-md': ['14px', { lineHeight: '20px', fontWeight: '400' }],
        'body-sm': ['14px', { lineHeight: '20px', fontWeight: '400' }],
        'label-md': ['12px', { lineHeight: '16px', letterSpacing: '0.05em', fontWeight: '600' }],
        'currency-display': ['30px', { lineHeight: '36px', letterSpacing: '-0.02em', fontWeight: '600' }],
      },
    },
  },
  plugins: [],
};
