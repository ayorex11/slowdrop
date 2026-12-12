import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type Theme = "dark" | "light";

interface Prefs {
  theme: Theme;
  setTheme: (t: Theme) => void;
  toggleTheme: () => void;
  reduceMotion: boolean; // in-app toggle
  setReduceMotion: (v: boolean) => void;
  motionOff: boolean; // toggle OR system setting
}

const K_THEME = "slowdrop:theme";
const K_MOTION = "slowdrop:reduce-motion";

const PrefsCtx = createContext<Prefs | null>(null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => (localStorage.getItem(K_THEME) === "light" ? "light" : "dark"));
  const [reduceMotion, setReduceMotionState] = useState<boolean>(() => localStorage.getItem(K_MOTION) === "true");
  const [systemReduce, setSystemReduce] = useState<boolean>(
    () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
  );

  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return;
    const on = (e: MediaQueryListEvent) => setSystemReduce(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const motionOff = reduceMotion || systemReduce;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
  }, [theme]);

  useEffect(() => {
    document.documentElement.classList.toggle("rm", motionOff);
  }, [motionOff]);

  const setTheme = useCallback((t: Theme) => {
    localStorage.setItem(K_THEME, t);
    setThemeState(t);
  }, []);
  const setReduceMotion = useCallback((v: boolean) => {
    localStorage.setItem(K_MOTION, String(v));
    setReduceMotionState(v);
  }, []);

  const value = useMemo<Prefs>(
    () => ({
      theme,
      setTheme,
      toggleTheme: () => setTheme(theme === "dark" ? "light" : "dark"),
      reduceMotion,
      setReduceMotion,
      motionOff,
    }),
    [theme, setTheme, reduceMotion, setReduceMotion, motionOff],
  );

  return <PrefsCtx.Provider value={value}>{children}</PrefsCtx.Provider>;
}

export function usePrefs(): Prefs {
  const ctx = useContext(PrefsCtx);
  if (!ctx) throw new Error("usePrefs must be used inside PrefsProvider");
  return ctx;
}
