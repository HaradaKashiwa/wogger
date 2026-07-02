import { useSyncExternalStore } from "react";
import { getColorMode, setColorMode, subscribeColorMode, toggleColorMode, type ColorMode } from "@/providers/theme";

export function useColorMode() {
  const mode = useSyncExternalStore(subscribeColorMode, getColorMode, () => "dark" as ColorMode);

  return {
    mode,
    setMode: setColorMode,
    toggle: toggleColorMode,
    isDark: mode === "dark",
  };
}
