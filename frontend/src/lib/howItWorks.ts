import { useSyncExternalStore } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { usePrefs } from "@/lib/prefs";

export const HOW_ID = "how-it-works";

// Tiny shared store: is the "How it works" section currently in view?
let inView = false;
const subs = new Set<() => void>();

export function setHowInView(v: boolean) {
  if (v === inView) return;
  inView = v;
  subs.forEach((f) => f());
}

export function useHowInView(): boolean {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => {
        subs.delete(cb);
      };
    },
    () => inView,
  );
}

export function scrollToHow(smooth: boolean) {
  document.getElementById(HOW_ID)?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
}

/** From any page: go home and smooth-scroll to #how-it-works. */
export function useGoToHow() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { motionOff } = usePrefs();
  return () => {
    if (pathname === "/") scrollToHow(!motionOff);
    else navigate(`/#${HOW_ID}`);
  };
}
