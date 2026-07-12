import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type Theme = "dark" | "light";

type ThemeContextValue = {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (t: Theme) => void;
};

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

const STORAGE_KEY = "lcinoly.theme";

function readInitialTheme(): Theme {
  if (typeof document !== "undefined") {
    // The anti-flash script in the root shell sets the class before hydration.
    return document.documentElement.classList.contains("light") ? "light" : "dark";
  }
  return "dark";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("dark");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setThemeState(readInitialTheme());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    root.classList.remove("dark", "light");
    root.classList.add(theme);
    root.style.colorScheme = theme;
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme, hydrated]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      toggleTheme: () => setThemeState((t) => (t === "dark" ? "light" : "dark")),
      setTheme: setThemeState,
    }),
    [theme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    // Safe fallback for isolated tests / SSR paths.
    return {
      theme: "dark",
      toggleTheme: () => {},
      setTheme: () => {},
    };
  }
  return ctx;
}

// Inline script string used in the root <head> to prevent flash of wrong theme.
export const THEME_INIT_SCRIPT = `
(function(){try{
  var s=localStorage.getItem(${JSON.stringify(STORAGE_KEY)});
  var t=s==='light'?'light':'dark';
  var r=document.documentElement;
  r.classList.remove('dark','light');
  r.classList.add(t);
  r.style.colorScheme=t;
}catch(e){document.documentElement.classList.add('dark');}})();
`;
