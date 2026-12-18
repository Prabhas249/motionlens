"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@marketing/components/ui/button";
import { setThemeWithoutTransition } from "@/lib/theme-switch";

// Icon crossfade: scale, opacity and a 4px blur, on the 200ms curve. The blur
// is what hides the moment both icons are on screen at once.
const iconBase =
    "h-[1.2rem] w-[1.2rem] text-primary transition-[transform,opacity,filter] duration-[200ms] ease-[cubic-bezier(0.2,0,0,1)]";

const noop = () => () => {};

export function ThemeToggle() {
    // resolvedTheme, not theme: the default is "system", so reading `theme`
    // meant a dark-OS user clicking the light icon actually got "dark".
    const { resolvedTheme, setTheme } = useTheme();
    const next = resolvedTheme === "dark" ? "light" : "dark";
    // The server can't know the theme, so name the button neutrally until the
    // client has rendered once. Otherwise every page logs a hydration mismatch.
    const hydrated = useSyncExternalStore(noop, () => true, () => false);
    const label = hydrated ? `Switch to ${next} mode` : "Switch theme";

    return (
        <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setThemeWithoutTransition(setTheme, next)}
            aria-label={label}
            title={label}
            className="press cursor-pointer rounded-full h-8 w-8"
        >
            <Sun
                className={`${iconBase} scale-100 opacity-100 blur-none dark:scale-25 dark:opacity-0 dark:blur-[4px]`}
            />
            <Moon
                className={`${iconBase} absolute scale-25 opacity-0 blur-[4px] dark:scale-100 dark:opacity-100 dark:blur-none`}
            />
        </Button>
    );
}
