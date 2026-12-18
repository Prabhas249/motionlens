import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { PageShell } from "@marketing/components/page-shell";
import { listShowcases } from "@/lib/showcase";
import { ContentNav } from "@marketing/components/content-nav";
import { AllRows, GalleryList } from "@marketing/components/gallery-list";
import type { GalleryItem } from "@/lib/gallery-filter";

export const revalidate = 1800;

export const metadata: Metadata = {
  title: "Animation gallery — real UI motion, decoded",
  description:
    "Real UI animations analyzed frame by frame: timings, easing, choreography, and agent-ready code. Every page is a live Motion Blueprint you can replay and recreate.",
  alternates: { canonical: "/animations" },
};

export default async function AnimationsIndex() {
  const showcases = await listShowcases();
  const items: GalleryItem[] = showcases.map((s) => ({
    slug: s.slug,
    title: s.title,
    mode: s.mode,
    tags: s.pattern_tags,
    summary: s.blueprint.summary,
  }));
  return (
    <PageShell
      eyebrow="Gallery"
      title="Real UI motion, decoded"
      intro="Every entry is a real analysis: the clip, the storyboard, and the exact timings + easing a developer (or their AI agent) can build from."
    >
      <ContentNav active="/animations" />
      <Suspense fallback={<AllRows items={items} />}>
        <GalleryList items={items} />
      </Suspense>
      <p className="text-sm text-muted-foreground">
        Want your animation decoded like this?{" "}
        <Link href="/login" className="font-medium text-[#2A48F0] hover:underline">
          Analyze any clip or live site
        </Link>{" "}
        — 5 free credits, no card.
      </p>
    </PageShell>
  );
}
