'use client';

import type { ReactNode } from 'react';

type AvatarProps = {
  children: ReactNode;
  variant?: 'filled' | 'outline';
  // 僅 variant="filled" 時有效；danger 紅色不隨淺/深色模式切換，所以固定搭配白色圖示。
  color?: string;
  size?: number;
  className?: string;
};

export function Avatar({
  children,
  variant = 'filled',
  color,
  size = 32,
  className = '',
}: AvatarProps) {
  if (variant === 'outline') {
    return (
      <div
        className={`flex shrink-0 items-center justify-center rounded-full border border-line bg-surface font-semibold text-ink ${className}`}
        style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold ${color ? 'text-white' : 'bg-accent text-accent-contrast'} ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.42),
        ...(color ? { backgroundColor: color } : {}),
      }}
    >
      {children}
    </div>
  );
}
