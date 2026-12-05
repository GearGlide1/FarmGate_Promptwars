import { AlertCircle } from 'lucide-react';
import type { Language } from '../domain/types';
import { addDays } from '../services/mock/seedData';

interface QuantityInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  language: Language;
  quickSteps?: number[];
  error?: string;
  placeholder?: string;
}

export function QuantityInput({
  id,
  label,
  value,
  onChange,
  language,
  quickSteps = [100, 250, 500],
  error,
  placeholder = '500',
}: QuantityInputProps) {
  const unit = language === 'hi' ? 'किलो' : 'kg';

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold text-[#18221B] mb-1.5">
        {label}
      </label>
      <div
        className={`flex items-center rounded-[8px] border bg-white min-h-[48px] overflow-hidden ${
          error ? 'border-[#B91C1C]' : 'border-[#DFE7DD] focus-within:border-[#14532D]'
        }`}
      >
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          className="w-full min-h-[48px] px-3.5 py-2 text-base text-[#18221B] bg-transparent focus:outline-none tabular-nums"
        />
        <span className="px-3.5 py-2 text-sm font-semibold text-[#66736A] bg-[#F8FAF7] border-l border-[#DFE7DD] shrink-0">
          {unit}
        </span>
      </div>
      {quickSteps.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {quickSteps.map((step) => (
            <button
              key={step}
              type="button"
              onClick={() => onChange(String(step))}
              className={`min-h-[36px] px-3 py-1 rounded-full text-sm font-semibold border transition-colors cursor-pointer ${
                value === String(step)
                  ? 'bg-[#EAF5E9] border-[#14532D] text-[#14532D]'
                  : 'bg-white border-[#DFE7DD] text-[#18221B] hover:bg-[#F8FAF7]'
              }`}
            >
              {step} {unit}
            </button>
          ))}
        </div>
      )}
      {error && (
        <p className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-[#B91C1C]" role="alert">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

interface PriceInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  language: Language;
  error?: string;
  placeholder?: string;
}

export function PriceInput({
  id,
  label,
  value,
  onChange,
  language,
  error,
  placeholder = '23',
}: PriceInputProps) {
  const unit = language === 'hi' ? '/ किलो' : '/ kg';

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold text-[#18221B] mb-1.5">
        {label}
      </label>
      <div
        className={`flex items-center rounded-[8px] border bg-white min-h-[48px] overflow-hidden ${
          error ? 'border-[#B91C1C]' : 'border-[#DFE7DD] focus-within:border-[#14532D]'
        }`}
      >
        <span className="px-3.5 py-2 text-base font-bold text-[#18221B] bg-[#F8FAF7] border-r border-[#DFE7DD]">
          ₹
        </span>
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          className="w-full min-h-[48px] px-3.5 py-2 text-base text-[#18221B] bg-transparent focus:outline-none tabular-nums"
        />
        <span className="px-3.5 py-2 text-sm font-semibold text-[#66736A] bg-[#F8FAF7] border-l border-[#DFE7DD] shrink-0">
          {unit}
        </span>
      </div>
      {error && (
        <p className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-[#B91C1C]" role="alert">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

interface DateInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  businessDate: string;
  language: Language;
  error?: string;
}

export function DateInput({
  id,
  label,
  value,
  onChange,
  businessDate,
  language,
  error,
}: DateInputProps) {
  const presets = [
    { labelHi: 'आज', labelEn: 'Today', date: businessDate },
    { labelHi: 'कल', labelEn: 'Tomorrow', date: addDays(businessDate, 1) },
    { labelHi: 'परसों', labelEn: 'Day after', date: addDays(businessDate, 2) },
  ];

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold text-[#18221B] mb-1.5">
        {label}
      </label>
      <div className="flex flex-wrap gap-2 mb-2">
        {presets.map((p) => {
          const active = value === p.date;
          return (
            <button
              key={p.date}
              type="button"
              onClick={() => onChange(p.date)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-full text-sm font-semibold border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#EAF5E9] border-[#14532D] text-[#14532D]'
                  : 'bg-white border-[#DFE7DD] text-[#18221B] hover:bg-[#F8FAF7]'
              }`}
            >
              {language === 'hi' ? p.labelHi : p.labelEn}
            </button>
          );
        })}
      </div>
      <input
        id={id}
        type="date"
        min={businessDate}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(error)}
        className={`w-full min-h-[48px] rounded-[8px] border bg-white px-3.5 py-2 text-base text-[#18221B] ${
          error ? 'border-[#B91C1C]' : 'border-[#DFE7DD]'
        }`}
      />
      {error && (
        <p className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-[#B91C1C]" role="alert">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
