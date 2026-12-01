'use client';

import { Moon, Sun } from 'lucide-react';
import { useColorMode } from '@/lib/color-mode-context';
import { IconButton } from '@/components/ui/IconButton';
import { Tooltip } from '@/components/ui/Tooltip';

export function ThemeToggle() {
  const { mode, toggleMode } = useColorMode();

  return (
    <Tooltip label={mode === 'dark' ? '切換成亮色主題' : '切換成深色主題'}>
      <IconButton onClick={toggleMode} aria-label="切換主題">
        {mode === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
      </IconButton>
    </Tooltip>
  );
}
