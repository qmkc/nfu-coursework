'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Header } from './Header';
import { Spinner } from '@/components/ui/Spinner';
import { Drawer, DrawerContent } from '@/components/ui/Drawer';
import type { Conversation } from '@/lib/types';

const SIDEBAR_WIDTH = 280;

type AppShellProps = {
  children: ReactNode;
  sidebar: ReactNode;
  modelSelector?: ReactNode;
  conversations: Conversation[];
  onDisableShare: (id: string) => Promise<void>;
};

export function AppShell({
  children,
  sidebar,
  modelSelector,
  conversations,
  onDisableShare,
}: AppShellProps) {
  const router = useRouter();
  const { status } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/login/');
    }
  }, [status, router]);

  if (status !== 'authenticated') {
    return (
      <div className="flex h-screen items-center justify-center">
        <Spinner size={32} />
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col">
      <Header
        onMenuClick={() => setMobileOpen(true)}
        modelSelector={modelSelector}
        conversations={conversations}
        onDisableShare={onDisableShare}
      />
      <div className="flex min-h-0 flex-1">
        <aside
          className="hidden shrink-0 border-r border-line bg-surface md:flex md:flex-col"
          style={{ width: SIDEBAR_WIDTH }}
        >
          {sidebar}
        </aside>

        <Drawer open={mobileOpen} onOpenChange={setMobileOpen}>
          <DrawerContent title="選單">
            <div
              onClick={() => setMobileOpen(false)}
              className="flex h-full flex-col"
            >
              {sidebar}
            </div>
          </DrawerContent>
        </Drawer>

        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      </div>
    </div>
  );
}
