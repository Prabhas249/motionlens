import Link from "next/link";
import type { Metadata } from "next";
import { PageShell } from "@marketing/components/page-shell";
import { POSTS } from "@marketing/lib/posts";
import { ContentNav } from "@marketing/components/content-nav";

export const metadata: Metadata = {
  title: "Blog",
  description:
    "Notes on UI motion, animation teardowns, and giving AI coding agents eyes for motion — from the team building MotionLens.",
};

export default function BlogIndex() {
  return (
    <PageShell
      title="Notes on motion."
      tone="Teardowns, measurements and how-tos."
      intro="How real interfaces move, measured frame by frame, and how to get an AI agent to build motion that matches."
      frame={3}
      wide
    >
      <ContentNav active="/blog" />
      <div className="flex flex-col">
        {POSTS.map((p, i) => (
          <Link
            key={p.slug}
            href={`/blog/${p.slug}`}
            className="group grid grid-cols-1 items-center gap-6 border-t border-border py-9 md:grid-cols-[1fr_280px] md:gap-12"
          >
            <div className="flex min-w-0 flex-col gap-3">
              <p className="text-[13px] text-muted-foreground">
                {p.tag} · {new Date(p.date).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })} · {p.minutes} min read
              </p>
              <h2 className="text-balance text-[24px] font-medium leading-[1.15] tracking-[-0.025em] text-foreground transition-colors duration-150 group-hover:text-[#1d33b8] md:text-[30px]">
                {p.title}
              </h2>
              <p className="max-w-xl text-[16px] leading-[1.65] text-muted-foreground">{p.description}</p>
            </div>
            <div className="relative aspect-[16/10] overflow-hidden rounded-[18px] bg-[#eef1fa]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/landing/frames/${String(((i * 4 + 5) % 11) + 1).padStart(2, "0")}.webp`}
                alt=""
                loading="lazy"
                className="absolute inset-0 size-full object-cover transition-transform duration-500 ease-[cubic-bezier(.22,1,.36,1)] group-hover:scale-[1.04]"
              />
            </div>
          </Link>
        ))}
      </div>
    </PageShell>
  );
}
