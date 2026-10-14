import React from 'react';

export interface CountryCodeOption {
  code: string;
  name: string;
  flag: string;
  digits: number;
}

export const SUPPORTED_COUNTRIES: CountryCodeOption[] = [
  { code: '+91', name: 'India', flag: '🇮🇳', digits: 10 },
  { code: '+1', name: 'USA / Canada', flag: '🇺🇸', digits: 10 },
  { code: '+44', name: 'United Kingdom', flag: '🇬🇧', digits: 10 },
  { code: '+65', name: 'Singapore', flag: '🇸🇬', digits: 8 },
  { code: '+971', name: 'UAE', flag: '🇦🇪', digits: 9 },
  { code: '+61', name: 'Australia', flag: '🇦🇺', digits: 9 },
  { code: '+60', name: 'Malaysia', flag: '🇲🇾', digits: 10 },
  { code: '+94', name: 'Sri Lanka', flag: '🇱🇰', digits: 9 }
];

interface PhoneInputProps {
  countryCode: string;
  onCountryCodeChange: (code: string) => void;
  phoneNumber: string;
  onPhoneNumberChange: (number: string) => void;
  error?: string;
  disabled?: boolean;
  label?: string;
  placeholder?: string;
  id?: string;
}

export const PhoneInput: React.FC<PhoneInputProps> = ({
  countryCode = '+91',
  onCountryCodeChange,
  phoneNumber,
  onPhoneNumberChange,
  error,
  disabled = false,
  label = 'Mobile Phone Number',
  placeholder = '98765 43210',
  id = 'phone-input'
}) => {
  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Keep only numeric digits
    const raw = e.target.value.replace(/\D/g, '');
    onPhoneNumberChange(raw);
  };

  const selectedCountry = SUPPORTED_COUNTRIES.find(c => c.code === countryCode) || SUPPORTED_COUNTRIES[0];

  return (
    <div className="w-full flex flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className="text-sm font-semibold text-slate-700 flex items-center justify-between">
          <span>{label}</span>
          <span className="text-xs text-slate-400 font-normal">
            {selectedCountry.flag} {selectedCountry.name} ({countryCode})
          </span>
        </label>
      )}

      <div
        className={`flex items-center rounded-xl border bg-white shadow-sm transition-all focus-within:ring-2 focus-within:ring-blue-500/20 ${
          error ? 'border-rose-400 focus-within:border-rose-500' : 'border-slate-300 focus-within:border-blue-600'
        } ${disabled ? 'bg-slate-50 opacity-60 cursor-not-allowed' : ''}`}
      >
        {/* Country Code Selector */}
        <div className="relative border-r border-slate-200 bg-slate-50/80 rounded-l-xl px-3 py-2.5 flex items-center gap-1.5 hover:bg-slate-100 transition-colors">
          <span className="text-lg leading-none" aria-hidden="true">
            {selectedCountry.flag}
          </span>
          <select
            value={countryCode}
            onChange={(e) => onCountryCodeChange(e.target.value)}
            disabled={disabled}
            className="bg-transparent text-sm font-bold text-slate-700 cursor-pointer outline-none pr-1"
            aria-label="Country Code"
          >
            {SUPPORTED_COUNTRIES.map((country) => (
              <option key={country.code} value={country.code} className="text-slate-800">
                {country.flag} {country.code} ({country.name})
              </option>
            ))}
          </select>
        </div>

        {/* Numeric Mobile Input */}
        <input
          id={id}
          type="tel"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={selectedCountry.digits + 2}
          value={phoneNumber}
          onChange={handlePhoneChange}
          disabled={disabled}
          placeholder={placeholder}
          className="flex-1 px-3.5 py-3 text-base text-slate-900 placeholder-slate-400 bg-transparent outline-none font-medium tracking-wide"
          autoComplete="tel-national"
        />
      </div>

      {error && (
        <p className="text-xs font-medium text-rose-600 flex items-center gap-1 mt-0.5 animate-fadeIn" role="alert">
          <svg className="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          {error}
        </p>
      )}
    </div>
  );
};

export default PhoneInput;
