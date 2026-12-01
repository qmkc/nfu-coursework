'use client';

import type { ButtonHTMLAttributes } from 'react';

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  size?: 'sm' | 'md';
  active?: boolean;
  // "onAccent"：用在已是 accent 底色的區塊上（如選中的側邊欄項目），要用
  // --color-accent-contrast 而非固定白色，否則深色模式下會跟白底一起消失。
  variant?: 'default' | 'onAccent';
  tone?: 'default' | 'accent' | 'danger';
};

const toneClasses: Record<NonNullable<IconButtonProps['tone']>, string> = {
  default: 'text-ink',
  accent: 'text-accent',
  danger: 'text-danger',
};

export function IconButton({
  size = 'md',
  active,
  variant = 'default',
  tone = 'default',
  className = '',
  ...props
}: IconButtonProps) {
  const dims = size === 'sm' ? 'h-7 w-7' : 'h-9 w-9';
  const surfaceClasses =
    variant === 'onAccent'
      ? 'text-accent-contrast hover:bg-accent-contrast/15'
      : active
        ? 'bg-accent/10 text-accent'
        : `hover:bg-ink/5 ${toneClasses[tone]}`;

  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${dims} ${surfaceClasses} ${className}`}
      {...props}
    />
  );
}
