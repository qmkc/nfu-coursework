'use client';

import type { ButtonHTMLAttributes } from 'react';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'solid' | 'outline' | 'ghost';
  tone?: 'accent' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
};

const sizeClasses: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'px-3 py-1.5 text-sm',
  md: 'px-4 py-2 text-sm',
  lg: 'px-5 py-2.5 text-base',
};

// 用 [variant, tone] 當 key，而不是把 class 字串拼起來：兩個都設 background-color 的
// Tailwind class 優先權相同，單純接在後面並不保證會覆蓋前面的。
const styleClasses: Record<string, string> = {
  'solid:accent':
    'bg-accent text-accent-contrast hover:opacity-85 disabled:opacity-50',
  'solid:danger':
    'bg-danger text-white hover:bg-danger-dark disabled:bg-danger/50',
  'outline:accent':
    'border border-line text-ink hover:bg-ink/5 disabled:opacity-50',
  'outline:danger':
    'border border-danger/40 text-danger hover:bg-danger/10 disabled:opacity-50',
  'ghost:accent': 'text-ink hover:bg-ink/5 disabled:opacity-50',
  'ghost:danger': 'text-danger hover:bg-danger/10 disabled:opacity-50',
};

export function Button({
  variant = 'solid',
  tone = 'accent',
  size = 'md',
  fullWidth,
  className = '',
  ...props
}: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:cursor-not-allowed ${sizeClasses[size]} ${styleClasses[`${variant}:${tone}`]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    />
  );
}
