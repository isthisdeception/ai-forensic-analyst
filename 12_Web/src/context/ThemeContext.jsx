import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

const THEME_STORAGE_KEY = "forensic_theme";
const ThemeContext = createContext(null);

function resolveInitialTheme(initialTheme) {
  if (initialTheme === "light" || initialTheme === "dark") {
    return initialTheme;
  }
  if (typeof window !== "undefined") {
    try {
      const saved = window.localStorage?.getItem(THEME_STORAGE_KEY);
      if (saved === "light" || saved === "dark") return saved;
    } catch {
      // ignore storage restrictions
    }
  }
  return "light";
}

export function ThemeProvider({ children, initialTheme }) {
  const [theme, setTheme] = useState(() => resolveInitialTheme(initialTheme));
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = theme;
      document.documentElement.classList.toggle("dark", theme === "dark");
    }
    if (typeof window !== "undefined") {
      try {
        window.localStorage?.setItem(THEME_STORAGE_KEY, theme);
      } catch {
        // ignore storage restrictions
      }
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const showToast = useCallback((message, tone = "info") => {
    setToast({ message, tone, id: Date.now() });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        toast,
        showToast,
        dismissToast,
      }}
    >
      <div data-theme={theme} className={theme === "dark" ? "dark" : "light"}>
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      theme: "light",
      setTheme: () => {},
      toggleTheme: () => {},
      toast: null,
      showToast: () => {},
      dismissToast: () => {},
    };
  }
  return ctx;
}
