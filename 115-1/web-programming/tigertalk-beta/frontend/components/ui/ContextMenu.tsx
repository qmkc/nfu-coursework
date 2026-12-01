'use client';

import * as RadixContextMenu from '@radix-ui/react-context-menu';
import type { ReactNode } from 'react';

export const ContextMenu = RadixContextMenu.Root;
export const ContextMenuTrigger = RadixContextMenu.Trigger;

export function ContextMenuContent({ children }: { children: ReactNode }) {
  return (
    <RadixContextMenu.Portal>
      <RadixContextMenu.Content className="z-50 min-w-45 overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-2xl outline-none">
        {children}
      </RadixContextMenu.Content>
    </RadixContextMenu.Portal>
  );
}

export function ContextMenuItem({
  children,
  onSelect,
  disabled,
  danger,
}: {
  children: ReactNode;
  onSelect?: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <RadixContextMenu.Item
      onSelect={onSelect}
      disabled={disabled}
      className={`flex cursor-pointer select-none items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm outline-none data-disabled:cursor-default data-disabled:opacity-50 data-highlighted:bg-accent/10 ${danger ? 'text-danger' : 'text-ink'}`}
    >
      {children}
    </RadixContextMenu.Item>
  );
}
