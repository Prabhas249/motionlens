import Link from "next/link";
import { cn } from "@marketing/lib/utils";

// Blog ↔ Gallery switcher shown on both content indexes — the two halves of
// the content machine cross-feed each other (and their link equity).
const TABS = [
  { href: "/blog", label: "Blog" },
  { href: "/animations", label: "Gallery" },
] as const;

export function ContentNav({ active }: { active: "/blog" | "/animations" }) {
  return (
    <nav className="flex w-fit gap-1 rounded-full bg-muted p-1">
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className={cn(
            "rounded-full px-4 py-1.5 text-sm font-medium transition-colors duration-150",
            active === t.href
              ? "bg-background text-foreground shadow-[0_1px_2px_rgb(15_23_80/0.12)]"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
