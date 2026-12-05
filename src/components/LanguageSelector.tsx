import { Globe } from 'lucide-react';
import type { Language } from '../domain/types';

interface LanguageSelectorProps {
  language: Language;
  onChange: (lang: Language) => void;
  compact?: boolean;
}

export function LanguageSelector({ language, onChange, compact = false }: LanguageSelectorProps) {
  return (
    <div
      role="group"
      aria-label="Language selection"
      className="inline-flex items-center rounded-full border border-[#DFE7DD] bg-white p-0.5 min-h-[40px]"
    >
      <Globe className="ml-2 mr-1 h-4 w-4 text-[#66736A] hidden sm:block" aria-hidden="true" />
      <button
        type="button"
        onClick={() => onChange('hi')}
        aria-pressed={language === 'hi'}
        className={`min-h-[36px] px-2.5 py-1 text-sm font-semibold rounded-full transition-colors cursor-pointer ${
          language === 'hi'
            ? 'bg-[#EAF5E9] text-[#14532D]'
            : 'text-[#66736A] hover:text-[#18221B]'
        }`}
      >
        हिंदी
      </button>
      <button
        type="button"
        onClick={() => onChange('en')}
        aria-pressed={language === 'en'}
        className={`min-h-[36px] px-2.5 py-1 text-sm font-semibold rounded-full transition-colors cursor-pointer ${
          language === 'en'
            ? 'bg-[#EAF5E9] text-[#14532D]'
            : 'text-[#66736A] hover:text-[#18221B]'
        }`}
      >
        {compact ? 'EN' : 'English'}
      </button>
    </div>
  );
}
