'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

const STORAGE_KEY = 'tigertalk-color-mode';

type Mode = 'light' | 'dark';

type ColorModeContextValue = {
  mode: Mode;
  toggleMode: () => void;
};

const ColorModeContext = createContext<ColorModeContextValue | null>(null);

function applyMode(mode: Mode) {
  document.documentElement.classList.toggle('dark', mode === 'dark');
}

export function ColorModeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>('light');

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    const initial: Mode =
      stored === 'light' || stored === 'dark'
        ? stored
        : window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light';
    setMode(initial);
    applyMode(initial);
  }, []);

  const toggleMode = () => {
    setMode((prev) => {
      const next: Mode = prev === 'light' ? 'dark' : 'light';
      window.localStorage.setItem(STORAGE_KEY, next);
      applyMode(next);
      return next;
    });
  };

  return (
    <ColorModeContext.Provider value={{ mode, toggleMode }}>
      {children}
    </ColorModeContext.Provider>
  );
}

export function useColorMode() {
  const ctx = useContext(ColorModeContext);
  if (!ctx)
    throw new Error('useColorMode must be used within ColorModeProvider');
  return ctx;
}
