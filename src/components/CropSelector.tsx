import { Check, Sprout } from 'lucide-react';
import { CROP_CATALOG } from '../assets/cropAssets';
import type { CropCode, Language } from '../domain/types';

interface CropSelectorProps {
  value: CropCode;
  customName: string;
  onChange: (code: CropCode) => void;
  onCustomNameChange: (name: string) => void;
  language: Language;
  error?: string;
  label?: string;
}

export function CropSelector({
  value,
  customName,
  onChange,
  onCustomNameChange,
  language,
  error,
  label,
}: CropSelectorProps) {
  return (
    <div>
      {label && (
        <label className="block text-sm font-semibold text-[#18221B] mb-2">{label}</label>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {CROP_CATALOG.map((crop) => {
          const selected = value === crop.code;
          return (
            <button
              key={crop.code}
              type="button"
              onClick={() => onChange(crop.code)}
              aria-pressed={selected}
              className={`relative flex flex-col items-center rounded-[12px] p-2 text-center transition-colors cursor-pointer min-h-[48px] ${
                selected
                  ? 'bg-[#EAF5E9] border-2 border-[#14532D]'
                  : 'bg-white border border-[#DFE7DD] hover:border-[#14532D]/50'
              }`}
            >
              {selected && (
                <span className="absolute top-1.5 right-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#15803D] text-white">
                  <Check className="h-3 w-3" aria-hidden="true" />
                </span>
              )}
              <div className="w-full aspect-[4/3] overflow-hidden rounded-[8px] bg-[#F8FAF7] mb-1.5">
                <img
                  src={crop.image}
                  alt={language === 'hi' ? crop.nameHi : crop.nameEn}
                  className="h-full w-full object-cover"
                />
              </div>
              <span className="text-sm font-semibold text-[#18221B]">
                {language === 'hi' ? crop.nameHi : crop.nameEn}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onChange('other')}
          aria-pressed={value === 'other'}
          className={`relative flex flex-col items-center justify-center rounded-[12px] p-2 text-center transition-colors cursor-pointer min-h-[104px] ${
            value === 'other'
              ? 'bg-[#EAF5E9] border-2 border-[#14532D]'
              : 'bg-white border border-[#DFE7DD] hover:border-[#14532D]/50'
          }`}
        >
          {value === 'other' && (
            <span className="absolute top-1.5 right-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#15803D] text-white">
              <Check className="h-3 w-3" aria-hidden="true" />
            </span>
          )}
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F8FAF7] border border-[#DFE7DD] mb-1.5 text-[#14532D]">
            <Sprout className="h-5 w-5" aria-hidden="true" />
          </div>
          <span className="text-sm font-semibold text-[#18221B]">
            {language === 'hi' ? 'अन्य' : 'Other'}
          </span>
        </button>
      </div>

      {value === 'other' && (
        <div className="mt-3">
          <label
            htmlFor="custom-crop-name"
            className="block text-sm font-semibold text-[#18221B] mb-1"
          >
            {language === 'hi' ? 'फसल का नाम लिखें' : 'Enter produce name'}
          </label>
          <input
            id="custom-crop-name"
            type="text"
            value={customName}
            onChange={(e) => onCustomNameChange(e.target.value)}
            placeholder={language === 'hi' ? 'जैसे: भिंडी, मटर, बैंगन' : 'e.g., Okra, Peas, Brinjal'}
            className="w-full min-h-[48px] rounded-[8px] border border-[#DFE7DD] bg-white px-3.5 py-2.5 text-base text-[#18221B] placeholder:text-[#66736A]"
          />
        </div>
      )}

      {error && (
        <p className="mt-1.5 text-sm font-medium text-[#B91C1C]" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
