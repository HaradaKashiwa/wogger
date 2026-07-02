import { Button } from "@cloudflare/kumo/components/button";
import { Moon, Sun } from "@phosphor-icons/react";
import { useColorMode } from "@/hooks/useColorMode";

export function ColorModeToggle() {
  const { isDark, toggle } = useColorMode();

  return (
    <Button
      variant="secondary"
      size="sm"
      shape="square"
      icon={isDark ? Sun : Moon}
      aria-label={isDark ? "切换到亮色模式" : "切换到暗色模式"}
      title={isDark ? "亮色模式" : "暗色模式"}
      onClick={toggle}
    />
  );
}
