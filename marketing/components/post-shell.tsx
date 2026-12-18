import { PageShell } from "@marketing/components/page-shell";
import type { Post } from "@marketing/lib/posts";

// Wraps a blog post in the editorial shell + BlogPosting structured data.
export function PostShell({ post, children }: { post: Post; children: React.ReactNode }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    datePublished: post.date,
    author: { "@type": "Organization", name: "MotionLens", url: "https://motionlens.dev" },
    publisher: { "@type": "Organization", name: "MotionLens", url: "https://motionlens.dev" },
    mainEntityOfPage: `https://motionlens.dev/blog/${post.slug}`,
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageShell
        eyebrow={`${post.tag} · ${new Date(post.date).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })} · ${post.minutes} min read`}
        title={post.title}
        intro={post.description}
      >
        {children}
      </PageShell>
    </>
  );
}

export function Code({ children }: { children: string }) {
  return (
    <pre className="whitespace-pre-wrap break-words rounded-[14px] bg-[#0B0B0C] p-5 font-mono text-[13px] leading-[1.7] text-[#e6e8ee] shadow-[0_20px_50px_-30px_rgb(15_23_80/0.6)]">
      {children}
    </pre>
  );
}
