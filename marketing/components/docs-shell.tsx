"use client";

import * as React from "react";
import { Footer } from "@marketing/components/section/footer";
import { cn } from "@marketing/lib/utils";

export type DocsSection = { id: string; title: string };

/** Docs layout: a sticky "On this page" list that follows the reader, and one readable column. */
export function DocsShell({ title, intro, sections, children }: { title: string; intro: string; sections: DocsSection[]; children: React.ReactNode }) {
  const [active, setActive] = React.useState(sections[0]?.id);

  React.useEffect(() => {
    const els = sections.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setActive(top.target.id);
      },
      { rootMargin: "-80px 0px -65% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [sections]);

  return (
    <main className="ml-[calc(50%-50vw)] w-screen bg-white text-[#0B0B0C]">
      <div className="mx-auto grid w-full max-w-[1200px] gap-12 px-[clamp(20px,4vw,40px)] pt-[clamp(40px,6vw,80px)] pb-32 grid-cols-1 lg:grid-cols-[200px_minmax(0,1fr)]">
        <nav aria-label="On this page" className="hidden lg:block">
          <div className="sticky top-24">
            <p className="mb-3 text-[13px] font-medium">On this page</p>
            <ul className="space-y-0.5 border-l border-[#ecebe6]">
              {sections.map((s) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    aria-current={active === s.id ? "location" : undefined}
                    className={cn(
                      "-ml-px block border-l py-1.5 pl-4 text-[14px] transition-[color,border-color] duration-150 ease-out",
                      active === s.id ? "border-[#2A48F0] text-[#0B0B0C]" : "border-transparent text-[#8a9096] hover:text-[#0B0B0C]",
                    )}
                  >
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>
        <article className="min-w-0 max-w-[720px]">
          <h1 className="text-balance text-[clamp(36px,5vw,56px)] font-medium leading-[1.02] tracking-[-0.045em]">{title}</h1>
          <p className="mt-5 text-pretty text-[18px] leading-[1.6] text-[#5d646a]">{intro}</p>
          <div className="docs-body mt-14 space-y-16 text-[16px] leading-[1.7] text-[#3f454a] [&_code]:rounded-[6px] [&_code]:bg-[#F4F3EF] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[13.5px] [&_code]:text-[#0B0B0C] [&_h2]:scroll-mt-24 [&_h2]:text-[28px] [&_h2]:font-medium [&_h2]:tracking-[-0.03em] [&_h2]:text-[#0B0B0C] [&_h3]:mt-8 [&_h3]:text-[17px] [&_h3]:font-medium [&_h3]:text-[#0B0B0C] [&_li]:mt-1.5 [&_ol]:ml-5 [&_ol]:list-decimal [&_p]:mt-4 [&_strong]:font-medium [&_strong]:text-[#0B0B0C] [&_ul]:ml-5 [&_ul]:list-disc [&_a]:text-[#2A48F0] [&_a:hover]:underline">
            {children}
          </div>
        </article>
      </div>
      <div className="mx-auto max-w-[1200px] border-t border-[#ecebe6]">
        <Footer />
      </div>
    </main>
  );
}

/** A table that stays readable on phones by scrolling sideways inside itself. */
export function DocsTable({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="mt-5 overflow-hidden rounded-[14px] border border-[#ecebe6] [&_code]:whitespace-nowrap">
      <table className="w-full border-collapse text-left text-[14px]">
        <thead>
          <tr className="border-b border-[#ecebe6] bg-[#fafaf8] text-[13px] text-[#5d646a]">
            {head.map((h) => (
              <th key={h} scope="col" className="px-4 py-2.5 font-normal max-sm:px-3">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-[#f1f0eb] align-top last:border-b-0">
              {r.map((c, j) => (
                <td key={j} className="px-4 py-3 max-sm:px-3 max-sm:[&_code]:text-[12px]">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
