import { InputHTMLAttributes } from 'react';
import { getCountry } from '../../config/country';
import { formatCnicInput } from '../../domain/validation';
import { inputCls } from './Field';

type Base = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & { error?: string | null };

// Mobile number. Opens the phone keypad on Android/iPhone.
export function PhoneInput({ value, onChange, error, ...rest }: Base & { value: string; onChange: (v: string) => void }) {
  return (
    <input
      type="tel"
      inputMode="tel"
      autoComplete="tel"
      placeholder={getCountry().phone.example}
      className={inputCls(error)}
      aria-invalid={!!error}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      {...rest}
    />
  );
}

// CNIC with dashes added while typing: 35202-1234567-1.
export function CnicInput({ value, onChange, error, ...rest }: Base & { value: string; onChange: (v: string) => void }) {
  return (
    <input
      inputMode="numeric"
      placeholder={getCountry().nationalId.example}
      maxLength={15}
      className={inputCls(error)}
      aria-invalid={!!error}
      value={value}
      onChange={(e) => onChange(formatCnicInput(e.target.value))}
      {...rest}
    />
  );
}

// Whole-rupee amount. Shows an empty box instead of "0" so it is easy to type.
export function MoneyInput({ value, onChange, error, ...rest }: Base & { value: number; onChange: (v: number) => void }) {
  return (
    <input
      type="number"
      inputMode="numeric"
      min={0}
      step={1}
      placeholder="0"
      className={inputCls(error)}
      aria-invalid={!!error}
      value={Number.isFinite(value) && value !== 0 ? value : ''}
      onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
      {...rest}
    />
  );
}
