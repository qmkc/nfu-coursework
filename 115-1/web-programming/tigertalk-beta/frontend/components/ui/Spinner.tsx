'use client';

export function Spinner({
  size = 20,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  return (
    <span
      role="status"
      aria-label="載入中"
      className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent text-accent ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
