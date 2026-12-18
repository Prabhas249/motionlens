"use client";

import * as React from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { cn } from "@marketing/lib/utils";

const GITHUB = "https://github.com/Prabhas249/motionlens";

const LINKS = [
  { name: "Examples", href: "/#examples" },
  { name: "How it works", href: "/#how" },
  { name: "Pricing", href: "/#pricing" },
  { name: "Docs", href: "/docs" },
  { name: "GitHub", href: GITHUB },
];

function Lockup() {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="MotionLens home">
      <span className="flex size-7 items-center justify-center rounded-lg bg-[#2A48F0] text-white">
        <BrandMark className="w-[19px]" />
      </span>
      <span className="text-[17px] font-medium tracking-[-0.035em]">MotionLens</span>
    </Link>
  );
}

/** White bar, links in the middle, one black button. A hairline appears once the page scrolls. */
export function Navbar() {
  const [scrolled, setScrolled] = React.useState(false);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  React.useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);

  return (
    <header
      className={cn(
        "sticky top-0 z-50 bg-white/85 text-[#0B0B0C] backdrop-blur-md transition-[box-shadow] duration-200 ease-out",
        scrolled && "shadow-[0_1px_0_rgb(0_0_0/0.08)]",
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-6 px-[clamp(20px,4vw,40px)]">
        <Lockup />
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <a
              key={l.name}
              href={l.href}
              className="rounded-full px-3 py-1.5 text-[14px] text-[#5d646a] transition-[background-color,color] duration-150 ease-out hover:bg-[#F4F3EF] hover:text-[#0B0B0C]"
            >
              {l.name}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/login" className="hidden rounded-full px-3 py-1.5 text-[14px] text-[#5d646a] hover:text-[#0B0B0C] sm:block">
            Sign in
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex h-9 items-center rounded-full bg-[#0B0B0C] px-4 text-[14px] font-medium text-white transition-transform duration-150 ease-out active:scale-[0.96]"
          >
            Open app
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            className="grid size-9 place-items-center rounded-full transition-[background-color,transform] duration-150 ease-out hover:bg-[#F4F3EF] active:scale-[0.96] md:hidden"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      {open && (
        <nav aria-label="Main" className="border-t border-[#ecebe6] bg-white px-[clamp(20px,4vw,40px)] pb-4 md:hidden">
          {[...LINKS, { name: "Sign in", href: "/login" }].map((l) => (
            <a key={l.name} href={l.href} onClick={() => setOpen(false)} className="block border-b border-[#f1f0eb] py-3.5 text-[16px]">
              {l.name}
            </a>
          ))}
        </nav>
      )}
    </header>
  );
}
