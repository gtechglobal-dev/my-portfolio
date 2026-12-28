import { useId } from 'react';
import {
  PHONE_COUNTRIES, findPhoneCountry, normalizePhoneInput, phoneCountryFlag,
} from '../lib/phone';

interface PhoneFieldProps {
  label: string;
  value: string;
  country: string;
  onChange: (value: string, countryCode: string) => void;
  placeholder?: string;
  required?: boolean;
  error?: string;
  className?: string;
}

export default function PhoneField({
  label, value, country, onChange, placeholder, required = false, error, className = '',
}: PhoneFieldProps) {
  const id = useId();
  const active = findPhoneCountry(country);
  const inputPlaceholder = placeholder ?? (active.code === 'NG' ? '706 687 5249' : 'Phone number');

  function commit(rawValue: string, nextCountryCode: string) {
    const resolved = normalizePhoneInput(rawValue, nextCountryCode);
    if (!rawValue.trim()) {
      onChange('', resolved.countryCode);
      return;
    }
    if (resolved.valid) onChange(resolved.local, resolved.countryCode);
    else onChange(rawValue, nextCountryCode);
  }

  return (
    <div className={`sm-field${className ? ` ${className}` : ''}`}>
      <label className="sm-field-label" htmlFor={id}>{label}{required ? ' *' : ''}</label>
      <div className="sm-phone-control">
        <select
          value={active.code}
          onChange={(event) => commit(value, event.target.value)}
          aria-label={`${label} country and country code`}
          title={`${active.name} (+${active.dial})`}
          className="sm-input sm-select sm-phone-country"
        >
          {PHONE_COUNTRIES.map((item) => (
            <option key={item.code} value={item.code}>{phoneCountryFlag(item.code)} +{item.dial}</option>
          ))}
        </select>
        <input
          id={id}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={value}
          onChange={(event) => onChange(event.target.value, active.code)}
          onBlur={() => commit(value, active.code)}
          placeholder={inputPlaceholder}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`sm-input sm-phone-input${error ? ' sm-input-invalid' : ''}`}
        />
      </div>
      {error ? <span id={`${id}-error`} className="sm-field-error" role="alert">{error}</span> : null}
    </div>
  );
}
