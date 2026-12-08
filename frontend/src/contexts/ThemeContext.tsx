import React, { createContext, useContext, useState, useEffect, useRef } from 'react';

export type Theme = 'light' | 'dark' | 'high-contrast';

interface ThemeContextType {
  theme: Theme;
  setTheme: (t: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: 'light',
  setTheme: () => {},
  toggleTheme: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<Theme>(() => {
    const saved = localStorage.getItem('eduattend_theme') as Theme | null;
    if (saved && ['light', 'dark', 'high-contrast'].includes(saved)) {
      return saved;
    }
    // Respect OS preference if no stored user preference
    if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  });

  const transitionTimerRef = useRef<NodeJS.Timeout | null>(null);

  const applyThemeClasses = (t: Theme, withTransition = true) => {
    const root = document.documentElement;

    if (withTransition) {
      // Add theme transition class to enable controlled 280ms easing across colors/backgrounds
      root.classList.add('theme-transition');
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = setTimeout(() => {
        root.classList.remove('theme-transition');
      }, 350);
    }

    root.classList.remove('dark', 'high-contrast');
    if (t !== 'light') {
      root.classList.add(t);
    }
  };

  const setTheme = (t: Theme) => {
    setThemeState(t);
    localStorage.setItem('eduattend_theme', t);
    applyThemeClasses(t, true);
  };

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
  };

  // Listen for OS color scheme adjustments when user hasn't explicitly overridden
  useEffect(() => {
    // Initial sync without transition flicker
    applyThemeClasses(theme, false);

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemChange = (e: MediaQueryListEvent) => {
      const userSaved = localStorage.getItem('eduattend_theme');
      if (!userSaved) {
        const nextTheme = e.matches ? 'dark' : 'light';
        setThemeState(nextTheme);
        applyThemeClasses(nextTheme, true);
      }
    };

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleSystemChange);
      return () => mediaQuery.removeEventListener('change', handleSystemChange);
    }
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
export default ThemeContext;
