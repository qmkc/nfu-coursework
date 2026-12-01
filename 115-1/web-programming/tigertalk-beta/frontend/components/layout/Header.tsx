'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { LogOut, Menu as MenuIcon, Settings, Share2, Users } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { ThemeToggle } from './ThemeToggle';
import { AccountSettingsDialog } from './AccountSettingsDialog';
import { ShareManagerDialog } from '@/components/chat/ShareManagerDialog';
import { IconButton } from '@/components/ui/IconButton';
import { Avatar } from '@/components/ui/Avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu';
import type { Conversation } from '@/lib/types';

type HeaderProps = {
  onMenuClick: () => void;
  modelSelector?: ReactNode;
  conversations: Conversation[];
  onDisableShare: (id: string) => Promise<void>;
};

export function Header({
  onMenuClick,
  modelSelector,
  conversations,
  onDisableShare,
}: HeaderProps) {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shareManagerOpen, setShareManagerOpen] = useState(false);

  async function handleLogout() {
    await logout();
    router.push('/login/');
  }

  return (
    <header className="flex items-center gap-2 border-b border-line px-2 py-2 sm:gap-3 sm:px-4">
      <IconButton
        className="md:hidden"
        onClick={onMenuClick}
        aria-label="開啟選單"
      >
        <MenuIcon size={20} />
      </IconButton>

      <Link
        href="/"
        className="hidden shrink-0 font-display text-lg italic text-ink sm:block"
      >
        TigerTalk
      </Link>

      <div className="flex-1" />

      {modelSelector}

      <ThemeToggle />

      {user && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="ml-1 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            >
              <Avatar size={32}>
                {user.displayName.charAt(0).toUpperCase()}
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuLabel>{user.email}</DropdownMenuLabel>
            <DropdownMenuItem onSelect={() => setSettingsOpen(true)}>
              <Settings size={16} />
              帳號設定
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setShareManagerOpen(true)}>
              <Share2 size={16} />
              管理分享連結
            </DropdownMenuItem>
            {user.isAdmin && (
              <DropdownMenuItem onSelect={() => router.push('/admin/')}>
                <Users size={16} />
                使用者管理
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={handleLogout}>
              <LogOut size={16} />
              登出
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      <AccountSettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
      <ShareManagerDialog
        open={shareManagerOpen}
        onOpenChange={setShareManagerOpen}
        conversations={conversations}
        onDisableShare={onDisableShare}
      />
    </header>
  );
}
