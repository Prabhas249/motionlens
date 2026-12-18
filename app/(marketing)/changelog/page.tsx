import type { Metadata } from "next";
import { PageShell } from "@marketing/components/page-shell";
import { RELEASES } from "@marketing/lib/changelog";

export const metadata: Metadata = {
  title: "Changelog",
  description: "Everything that shipped in MotionLens, newest first.",
  alternates: { canonical: "/changelog" },
};

const REPO = "https://github.com/Prabhas249/motionlens";
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

export default function Page() {
  return (
    <PageShell title="Changelog." tone="What shipped, newest first." frame={9} wide>
      <ol className="flex flex-col">
        {RELEASES.map((r) => (
          <li key={r.date} className="grid grid-cols-1 gap-4 border-t border-border py-10 md:grid-cols-[200px_1fr] md:gap-12">
            <time dateTime={r.date} className="text-[14px] text-muted-foreground md:pt-1.5">
              {day(r.date)}
            </time>
            <div className="flex min-w-0 flex-col gap-5">
              <h2 className="text-[24px] font-medium leading-[1.2] tracking-[-0.025em] text-foreground md:text-[28px]">{r.title}</h2>
              <ul className="flex flex-col gap-3">
                {r.items.map((it) => (
                  <li key={it.text} className="flex gap-3 text-[16px] leading-[1.65] text-[#4b4f58] dark:text-muted-foreground">
                    <span aria-hidden className="mt-[11px] size-1.5 shrink-0 rounded-full bg-[#1d33b8]" />
                    <span>
                      {it.text}
                      {it.pr && (
                        <>
                          {" "}
                          <a
                            href={`${REPO}/pull/${it.pr}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-mono text-[13px] text-muted-foreground transition-colors duration-150 hover:text-foreground"
                          >
                            #{it.pr}
                          </a>
                        </>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ol>
      <p className="text-[15px] text-muted-foreground">
        Every change is a public pull request on{" "}
        <a href={`${REPO}/pulls?q=is%3Amerged`} target="_blank" rel="noopener noreferrer" className="font-medium text-foreground underline underline-offset-4">
          GitHub
        </a>
        .
      </p>
    </PageShell>
  );
}
