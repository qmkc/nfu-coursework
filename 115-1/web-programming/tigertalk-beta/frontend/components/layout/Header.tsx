'use client';

import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { LogOut, Menu as MenuIcon } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { ThemeToggle } from './ThemeToggle';
import { IconButton } from '@/components/ui/IconButton';
import { Avatar } from '@/components/ui/Avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu';

type HeaderProps = {
  onMenuClick: () => void;
  modelSelector?: ReactNode;
};

export function Header({ onMenuClick, modelSelector }: HeaderProps) {
  const router = useRouter();
  const { user, logout } = useAuth();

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

      <span className="hidden shrink-0 font-display text-lg italic text-ink sm:block">
        TigerTalk
      </span>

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
            <DropdownMenuItem onSelect={handleLogout}>
              <LogOut size={16} />
              登出
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </header>
  );
}
