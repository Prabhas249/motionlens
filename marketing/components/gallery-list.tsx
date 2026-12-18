"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@marketing/lib/utils";
import { MODES, TYPES, countWith, href, matches, modeOf, readFilter, type Filter, type GalleryItem } from "@/lib/gallery-filter";

function Rows({ items }: { items: GalleryItem[] }) {
  return (
    <div className="flex flex-col divide-y divide-border">
      {items.map((s) => (
        <Link key={s.slug} href={`/animations/${s.slug}`} className="group flex flex-col gap-2 py-6 first:pt-0">
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-muted-foreground">
            <span className="text-[#2A48F0] capitalize">{modeOf(s.mode)}</span>
            {s.tags.slice(0, 4).map((t) => (
              <span key={t} className="rounded-full border border-border px-2 py-0.5">
                {t}
              </span>
            ))}
          </div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground transition-colors group-hover:text-[#2A48F0]">
            {s.title}
          </h2>
          {s.summary && <p className="text-[15px] leading-relaxed text-muted-foreground">{s.summary}</p>}
        </Link>
      ))}
    </div>
  );
}

function Chip({ to, on, label, count }: { to: string; on: boolean; label: string; count: number }) {
  return (
    <Link
      href={to}
      scroll={false}
      replace
      aria-current={on ? "true" : undefined}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A48F0]",
        on ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:text-foreground",
        !on && count === 0 && "opacity-40",
      )}
    >
      {label}
      <span className="font-mono text-[11px] tabular-nums opacity-70">{count}</span>
    </Link>
  );
}

/** Before the URL is read (and for crawlers) the page shows every entry, unchanged. */
export function AllRows({ items }: { items: GalleryItem[] }) {
  return <Rows items={items} />;
}

export function GalleryList({ items }: { items: GalleryItem[] }) {
  const path = usePathname();
  const f = readFilter(useSearchParams());
  const shown = items.filter((i) => matches(i, f));
  const to = (next: Filter) => `${path}${href(next)}`;
  const filtered = !!(f.type || f.mode);

  return (
    <>
      <nav aria-label="Filter animations" className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          {TYPES.map((t) => {
            const on = f.type === t.id;
            return (
              <Chip key={t.id} on={on} label={t.label} count={countWith(items, { ...f, type: t.id })} to={to({ ...f, type: on ? undefined : t.id })} />
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {MODES.map((m) => {
            const on = f.mode === m.id;
            return (
              <Chip key={m.id} on={on} label={m.label} count={countWith(items, { ...f, mode: m.id })} to={to({ ...f, mode: on ? undefined : m.id })} />
            );
          })}
          {filtered && (
            <Link href={path} scroll={false} replace className="ml-1 text-[13px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              Clear
            </Link>
          )}
        </div>
        <p aria-live="polite" className="font-mono text-[11px] text-muted-foreground tabular-nums">
          {filtered ? `${shown.length} of ${items.length}` : `${items.length} animations`}
        </p>
      </nav>
      {shown.length ? (
        <Rows items={shown} />
      ) : (
        <p className="text-sm text-muted-foreground">
          Nothing matches both filters.{" "}
          <Link href={path} scroll={false} replace className="font-medium text-[#2A48F0] hover:underline">
            Clear them
          </Link>{" "}
          to see all {items.length}.
        </p>
      )}
    </>
  );
}
