'use client';

import * as RadixDialog from '@radix-ui/react-dialog';
import type { ReactNode } from 'react';

export const Drawer = RadixDialog.Root;

export function DrawerContent({
  children,
  title,
  className = '',
}: {
  children: ReactNode;
  title: string;
  className?: string;
}) {
  return (
    <RadixDialog.Portal>
      <RadixDialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
      <RadixDialog.Content
        className={`fixed inset-y-0 left-0 z-50 w-72 border-r border-line bg-surface shadow-2xl outline-none ${className}`}
      >
        <RadixDialog.Title className="sr-only">{title}</RadixDialog.Title>
        {children}
      </RadixDialog.Content>
    </RadixDialog.Portal>
  );
}
