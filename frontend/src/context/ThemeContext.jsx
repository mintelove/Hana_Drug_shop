import { createContext, useContext, useEffect, useState } from "react";

const ThemeContext = createContext(null);

const resolveInitialTheme = () => {
  try {
    const saved = localStorage.getItem("theme");
    return saved === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
};

export const ThemeProvider = ({ children }) => {
  const [theme, setThemeState] = useState(() => {
    const initial = resolveInitialTheme();
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-theme", initial);
      document.documentElement.style.colorScheme = initial;
    }
    return initial;
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.style.colorScheme = theme;
    try {
      localStorage.setItem("theme", theme);
    } catch {
      // Ignore storage write failures
    }
  }, [theme]);

  const setTheme = (next) => {
    setThemeState((prev) => {
      const resolved = typeof next === "function" ? next(prev) : next;
      return resolved === "dark" ? "dark" : "light";
    });
  };

  const toggleTheme = () => {
    setThemeState((prev) => (prev === "light" ? "dark" : "light"));
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark: theme === "dark",
        setTheme,
        toggleTheme
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return ctx;
};
