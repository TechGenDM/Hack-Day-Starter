"use client";

import { useSyncExternalStore } from "react";

export type Theme = "dark" | "light";
import { THEME_KEY } from "./theme-script";
const EVENT = "hds-theme-change";

function read(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* private mode: the choice just won't persist */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function toggleTheme() {
  setTheme(read() === "light" ? "dark" : "light");
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, read, () => "dark");
}
