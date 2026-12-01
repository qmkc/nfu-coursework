'use client';

import { useEffect, useRef, type TextareaHTMLAttributes } from 'react';

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  maxRows?: number;
};

export function Textarea({
  maxRows,
  className = '',
  value,
  ...props
}: TextareaProps) {
  const ref = useRef<HTMLTextAreaElement>(null);

  // 沒有現成套件可用，自己量 scrollHeight 來做自動長高，並以 maxRows 限制上限。
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    const lineHeight =
      parseFloat(getComputedStyle(el).lineHeight || '24') || 24;
    const maxHeight = maxRows ? lineHeight * maxRows : Infinity;
    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
  }, [value, maxRows]);

  return (
    <textarea
      ref={ref}
      value={value}
      className={`w-full resize-none bg-transparent text-sm leading-6 text-ink outline-none placeholder:text-muted ${className}`}
      {...props}
    />
  );
}
