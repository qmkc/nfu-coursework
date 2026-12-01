'use client';

import * as RadixSelect from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';

export const Select = RadixSelect.Root;

export function SelectTrigger({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <RadixSelect.Trigger
      className={`inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-ink outline-none transition-colors focus:ring-2 focus:ring-accent/30 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {children}
      <RadixSelect.Icon>
        <ChevronDown size={14} className="text-muted" />
      </RadixSelect.Icon>
    </RadixSelect.Trigger>
  );
}

export function SelectContent({ children }: { children: ReactNode }) {
  return (
    <RadixSelect.Portal>
      <RadixSelect.Content
        position="popper"
        sideOffset={6}
        className="z-50 overflow-hidden rounded-xl border border-line bg-surface shadow-2xl"
      >
        <RadixSelect.Viewport className="max-h-72 p-1">
          {children}
        </RadixSelect.Viewport>
      </RadixSelect.Content>
    </RadixSelect.Portal>
  );
}

export function SelectGroupLabel({ children }: { children: ReactNode }) {
  return (
    <RadixSelect.Label className="px-2 py-1.5 text-xs font-medium text-muted">
      {children}
    </RadixSelect.Label>
  );
}

export const SelectGroup = RadixSelect.Group;

export function SelectItem({
  value,
  leading,
  children,
  disabled,
}: {
  value: string;
  leading?: ReactNode;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <RadixSelect.Item
      value={value}
      disabled={disabled}
      className="relative flex cursor-pointer select-none items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-ink outline-none data-disabled:cursor-default data-disabled:opacity-50 data-highlighted:bg-accent/10"
    >
      {leading}
      <RadixSelect.ItemText>{children}</RadixSelect.ItemText>
      <RadixSelect.ItemIndicator className="absolute right-2">
        <Check size={14} />
      </RadixSelect.ItemIndicator>
    </RadixSelect.Item>
  );
}
