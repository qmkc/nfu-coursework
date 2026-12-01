'use client';

import type { ReactNode } from 'react';

export function Alert({
  children,
  severity = 'error',
}: {
  children: ReactNode;
  severity?: 'error' | 'info';
}) {
  const styles =
    severity === 'error'
      ? 'bg-danger/10 text-danger border-danger/20'
      : 'bg-accent/10 text-accent border-accent/20';

  return (
    <div
      role="alert"
      className={`rounded-lg border px-3 py-2 text-sm ${styles}`}
    >
      {children}
    </div>
  );
}
