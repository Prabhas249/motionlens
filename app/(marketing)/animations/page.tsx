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
      title="Real UI motion, decoded."
      tone="Every entry is a real run."
      intro="The clip, the storyboard, and the timings and easing a developer, or their AI agent, can build from."
      frame={6}
      wide
    >
      <ContentNav active="/animations" />
      <Suspense fallback={<AllRows items={items} />}>
        <GalleryList items={items} />
      </Suspense>
      <p className="text-sm text-muted-foreground">
        Want your animation decoded like this?{" "}
        <Link href="/dashboard" className="font-medium text-foreground underline underline-offset-4">
          Measure any page or clip
        </Link>
        . No account needed.
      </p>
    </PageShell>
  );
}
