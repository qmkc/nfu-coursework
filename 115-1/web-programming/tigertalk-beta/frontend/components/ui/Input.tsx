'use client';

import { useId, type InputHTMLAttributes, type ReactNode } from 'react';

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  helperText?: string;
  leadingIcon?: ReactNode;
};

export function Input({
  label,
  helperText,
  leadingIcon,
  id,
  className = '',
  ...props
}: InputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;

  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-ink">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {leadingIcon && (
          <span className="pointer-events-none absolute left-3 flex items-center text-muted">
            {leadingIcon}
          </span>
        )}
        <input
          id={inputId}
          className={`w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition-colors placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/20 ${leadingIcon ? 'pl-9' : ''} ${className}`}
          {...props}
        />
      </div>
      {helperText && <p className="text-xs text-muted">{helperText}</p>}
    </div>
  );
}
