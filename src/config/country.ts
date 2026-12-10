// ============================================================
// Everything that changes by country lives here, so India can be added
// later without touching screens. Pakistan (PK) is the only live country.
// ============================================================

export type CountryCode = 'PK';
// Later: export type CountryCode = 'PK' | 'IN';

export type PaymentMethod = 'Cash' | 'JazzCash' | 'Easypaisa' | 'Bank transfer' | 'Raast' | 'Other';
export type Language = 'en' | 'ur';

export interface CountryConfig {
  code: CountryCode;
  name: string;
  currency: { code: string; symbol: string; locale: string };
  timezone: string;
  phone: {
    countryCode: string; // digits only, e.g. "92"
    localPattern: RegExp; // what the user types, digits only
    example: string; // shown as placeholder
  };
  nationalId: {
    name: string; // "CNIC"
    digits: number;
    example: string;
  };
  // Cash first: it's how most rent is still collected.
  paymentMethods: PaymentMethod[];
  defaultLanguage: Language;
  languages: Language[];
}

export const COUNTRIES: Record<CountryCode, CountryConfig> = {
  PK: {
    code: 'PK',
    name: 'Pakistan',
    currency: { code: 'PKR', symbol: 'Rs', locale: 'en-PK' },
    timezone: 'Asia/Karachi',
    phone: {
      countryCode: '92',
      // Mobile numbers: 03XX XXXXXXX (11 digits)
      localPattern: /^03\d{9}$/,
      example: '0300-1234567',
    },
    nationalId: { name: 'CNIC', digits: 13, example: '35202-1234567-1' },
    paymentMethods: ['Cash', 'JazzCash', 'Easypaisa', 'Bank transfer', 'Raast', 'Other'],
    defaultLanguage: 'en',
    languages: ['en', 'ur'],
  },
};

// Until organizations have a country column (Phase 2), every workspace is PK.
export const DEFAULT_COUNTRY: CountryCode = 'PK';

export const getCountry = (code: CountryCode = DEFAULT_COUNTRY): CountryConfig => COUNTRIES[code];
