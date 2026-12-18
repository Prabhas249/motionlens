import Link from "next/link";
import { MotionLensLogo } from "@marketing/components/motionlens-logo";

const GITHUB = "https://github.com/Prabhas249/motionlens";

const COLUMNS: { title: string; links: { title: string; url: string }[] }[] = [
  {
    title: "Product",
    links: [
      { title: "Measure a page", url: "/dashboard" },
      { title: "Gallery", url: "/animations" },
      { title: "Pricing", url: "/#pricing" },
      { title: "For your agent", url: "/docs#mcp" },
    ],
  },
  {
    title: "Learn",
    links: [
      { title: "Docs", url: "/docs" },
      { title: "API reference", url: "/api-reference" },
      { title: "Notes on motion", url: "/blog" },
      { title: "Changelog", url: "/changelog" },
    ],
  },
  {
    title: "Open source",
    links: [
      { title: "GitHub", url: GITHUB },
      { title: "npm package", url: "https://www.npmjs.com/package/motionlens-mcp" },
      { title: "Brand", url: "/brand" },
      { title: "About", url: "/about" },
    ],
  },
];

export function Footer() {
  return (
    <footer id="footer" className="w-full bg-white text-[#0B0B0C]">
      <div className="mx-auto grid w-full max-w-[1200px] grid-cols-1 gap-12 px-[clamp(20px,4vw,40px)] pt-16 pb-10 md:grid-cols-[1fr_1.4fr]">
        <div className="max-w-[34ch]">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <MotionLensLogo className="size-7" animated={false} tile />
            <span className="text-[17px] font-medium tracking-[-0.035em]">MotionLens</span>
          </Link>
          <p className="mt-4 text-[15px] leading-[1.6] text-[#5d646a]">
            Measures UI animation from live pages and recordings, and hands the exact timings to your AI agent.
          </p>
          <p className="mt-4 text-[14px] text-[#5d646a]">
            Built by{" "}
            <a href="https://x.com/Prabhas_24_" target="_blank" rel="noopener noreferrer" className="text-[#0B0B0C] hover:underline">
              @Prabhas_24_
            </a>{" "}
            and{" "}
            <a href="https://x.com/rithiksai03" target="_blank" rel="noopener noreferrer" className="text-[#0B0B0C] hover:underline">
              @rithiksai03
            </a>
            . <a href="mailto:support@motionlens.dev" className="text-[#0B0B0C] hover:underline">support@motionlens.dev</a>
          </p>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {COLUMNS.map((c) => (
            <div key={c.title}>
              <p className="text-[13px] text-[#8a9096]">{c.title}</p>
              <ul className="mt-3 space-y-2">
                {c.links.map((l) => (
                  <li key={l.title}>
                    <Link href={l.url} className="text-[15px] transition-colors duration-150 hover:text-[#2A48F0]">
                      {l.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-[#ecebe6] px-[clamp(20px,4vw,40px)] py-6 text-[13px] text-[#8a9096]">
        <span>
          MIT licensed. Hero plate: Eadweard Muybridge, <i>The Horse in Motion</i>, 1878, public domain.
        </span>
        <span className="flex gap-5">
          <Link href="/privacy" className="hover:text-[#0B0B0C]">Privacy</Link>
          <Link href="/terms" className="hover:text-[#0B0B0C]">Terms</Link>
        </span>
      </div>
    </footer>
  );
}
