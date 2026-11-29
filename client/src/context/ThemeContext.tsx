import React, { createContext, useContext, useEffect, useState } from 'react';
import type { Lang } from '../i18n/translations';

interface ThemeCtx {
  dark: boolean;
  toggleTheme: () => void;
  lang: Lang;
  setLang: (l: Lang) => void;
}

const ThemeContext = createContext<ThemeCtx>({
  dark: false,
  toggleTheme: () => {},
  lang: 'uz',
  setLang: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [dark, setDark] = useState<boolean>(() => localStorage.getItem('tk_theme') === 'dark');
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem('tk_lang');
    return saved === 'ru' || saved === 'en' ? saved : 'uz';
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('brand');
    if (dark) {
      root.classList.add('dark');
      localStorage.setItem('tk_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('tk_theme', 'light');
    }
  }, [dark]);

  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem('tk_lang', l);
  };

  return (
    <ThemeContext.Provider value={{ dark, toggleTheme: () => setDark((d) => !d), lang, setLang }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
