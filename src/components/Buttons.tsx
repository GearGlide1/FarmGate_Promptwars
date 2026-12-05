import React from 'react';
import { Loader2 } from 'lucide-react';

interface PrimaryButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'harvest';
  loading?: boolean;
  fullWidth?: boolean;
  children: React.ReactNode;
}

export function PrimaryButton({
  variant = 'default',
  loading = false,
  fullWidth = false,
  disabled,
  className = '',
  children,
  ...rest
}: PrimaryButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 text-base font-semibold transition-transform duration-150 active:scale-[0.99] disabled:opacity-55 disabled:pointer-events-none cursor-pointer';
  const variantClasses =
    variant === 'harvest'
      ? 'bg-[#F5A900] hover:bg-[#DFA000] text-[#18221B] rounded-[10px]'
      : 'bg-[#14532D] hover:bg-[#0F3F22] text-white rounded-[8px]';
  const widthClass = fullWidth ? 'w-full' : '';

  return (
    <button
      disabled={disabled || loading}
      className={`${base} ${variantClasses} ${widthClass} ${className}`}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      <span className="inline-flex items-center gap-2">{children}</span>
    </button>
  );
}

interface SecondaryButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  fullWidth?: boolean;
  children: React.ReactNode;
}

export function SecondaryButton({
  loading = false,
  fullWidth = false,
  disabled,
  className = '',
  children,
  ...rest
}: SecondaryButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 text-base font-semibold rounded-[8px] bg-white border border-[#DFE7DD] text-[#18221B] hover:bg-[#F8FAF7] hover:border-[#14532D] transition-colors duration-150 active:scale-[0.99] disabled:opacity-55 disabled:pointer-events-none cursor-pointer';
  const widthClass = fullWidth ? 'w-full' : '';

  return (
    <button
      disabled={disabled || loading}
      className={`${base} ${widthClass} ${className}`}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      <span className="inline-flex items-center gap-2">{children}</span>
    </button>
  );
}
