import { Footer } from "@marketing/components/section/footer";
import { UrlForm } from "@marketing/components/landing/url-form";

// One shell for every inner page: a quiet meta line, a big two-tone title, a
// frame of Muybridge's plate (the same place the home page stands in), the
// content, then the same "measure one" ending as the home page.

const FRAMES = 11;

function frameFor(title: string, frame?: number): string {
  let n = frame;
  if (!n) {
    let h = 0;
    for (const c of title) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    n = (h % FRAMES) + 1;
  }
  return `/landing/frames/${String(n).padStart(2, "0")}.webp`;
}

export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function PageShell({
  eyebrow,
  title,
  tone,
  intro,
  frame,
  plain = false,
  wide = false,
  cta = true,
  children,
}: {
  /** A quiet line above the title: a date, a category. */
  eyebrow?: string;
  title: string;
  /** A second line of the title, set in grey. */
  tone?: string;
  intro?: string;
  /** Which plate frame (1–11) to show. Defaults to one picked from the title. */
  frame?: number;
  /** No picture: legal pages and reference. */
  plain?: boolean;
  /** Content at the full page width instead of a reading column. */
  wide?: boolean;
  cta?: boolean;
  children: React.ReactNode;
}) {
  return (
    <main className="ml-[calc(50%-50vw)] flex w-screen flex-col bg-white pt-16 dark:bg-background">
      <header className="mx-auto w-full max-w-5xl px-6 pt-14 md:pt-24">
        {eyebrow && <p className="mb-5 text-[13px] text-muted-foreground">{eyebrow}</p>}
        <h1 className="max-w-4xl text-balance text-[38px] font-medium leading-[1.04] tracking-[-0.035em] text-foreground md:text-[56px]">
          {title}
          {tone && <span className="block text-[#9aa0a6]">{tone}</span>}
        </h1>
        {intro && (
          <p className="mt-6 max-w-2xl text-pretty text-[17px] leading-[1.6] text-muted-foreground md:text-lg">
            {intro}
          </p>
        )}
        {!plain && (
          <div className="relative mt-12 h-[150px] overflow-hidden rounded-[24px] bg-[#eef1fa] md:h-[240px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={frameFor(title, frame)}
              alt=""
              className="absolute inset-0 size-full select-none object-cover object-[50%_45%]"
              draggable={false}
            />
          </div>
        )}
      </header>

      <div className={`mx-auto w-full max-w-5xl px-6 py-14 md:py-20 ${plain ? "md:pt-14" : ""}`}>
        <div className={`flex min-w-0 flex-col gap-14 ${wide ? "" : "max-w-3xl"}`}>{children}</div>
      </div>

      {cta && (
        <div className="mx-auto w-full max-w-5xl px-6 pb-20">
          <div className="grid grid-cols-1 items-end gap-8 rounded-[24px] bg-[#eef1fa] p-8 md:grid-cols-[1fr_minmax(0,420px)] md:p-12 dark:bg-white/[0.04]">
            <h2 className="text-balance text-[30px] font-medium leading-[1.05] tracking-[-0.03em] text-foreground md:text-[40px]">
              Measure your first animation.
              <span className="block text-[#9aa0a6]">No account needed.</span>
            </h2>
            <UrlForm />
          </div>
        </div>
      )}

      <div className="border-t border-border">
        <Footer />
      </div>
    </main>
  );
}

export function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={slugify(title)} className="flex min-w-0 scroll-mt-24 flex-col gap-4">
      <h2 className="text-balance text-[24px] font-medium leading-[1.2] tracking-[-0.025em] text-foreground md:text-[28px]">
        {title}
      </h2>
      <div className="flex min-w-0 flex-col gap-4 text-[16px] leading-[1.75] text-[#4b4f58] dark:text-muted-foreground [&_a]:font-medium [&_a]:text-foreground [&_a]:underline [&_a]:decoration-foreground/25 [&_a]:underline-offset-4 [&_a:hover]:decoration-foreground [&_strong]:font-medium [&_strong]:text-foreground">
        {children}
      </div>
    </section>
  );
}
