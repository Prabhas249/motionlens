"use client";

import { useSyncExternalStore } from "react";
import { MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { setThemeWithoutTransition } from "@/lib/theme-switch";

// Icon crossfade: scale, opacity and a 4px blur. Transform + opacity stay on
// the compositor; the blur bridges the frame where both icons are visible.
const iconBase =
  "size-4 transition-[transform,opacity,filter] duration-[200ms] ease-[cubic-bezier(0.2,0,0,1)]";

const noop = () => () => {};

export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const next = resolvedTheme === "dark" ? "light" : "dark";
  // The server can't know the theme: name the button neutrally until hydrated.
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const label = hydrated ? `Switch to ${next} mode` : "Switch theme";

  return (
    <Button
      type="button"
      aria-label={label}
      title={label}
      size="icon-sm"
      variant="outline"
      className={className}
      onClick={() => setThemeWithoutTransition(setTheme, next)}
    >
      <SunIcon
        className={`${iconBase} scale-100 opacity-100 blur-none dark:scale-25 dark:opacity-0 dark:blur-[4px]`}
      />
      <MoonIcon
        className={`${iconBase} absolute scale-25 opacity-0 blur-[4px] dark:scale-100 dark:opacity-100 dark:blur-none`}
      />
    </Button>
  );
}
