export type ColorMode = "light" | "dark";

const STORAGE_KEY = "wogger-mode";
const EVENT_NAME = "wogger:colormode";

export function getColorMode(): ColorMode {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === "light" || stored === "dark") return stored;
  return "dark";
}

export function setColorMode(mode: ColorMode): void {
  localStorage.setItem(STORAGE_KEY, mode);
  document.documentElement.setAttribute("data-mode", mode);
  window.dispatchEvent(new CustomEvent<ColorMode>(EVENT_NAME, { detail: mode }));
}

export function toggleColorMode(): ColorMode {
  const next = getColorMode() === "dark" ? "light" : "dark";
  setColorMode(next);
  return next;
}

export function subscribeColorMode(onStoreChange: () => void): () => void {
  const handler = () => onStoreChange();
  window.addEventListener(EVENT_NAME, handler);
  return () => window.removeEventListener(EVENT_NAME, handler);
}

setColorMode(getColorMode());
