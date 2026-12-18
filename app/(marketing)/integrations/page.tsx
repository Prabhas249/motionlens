import type { Metadata } from "next";
import Link from "next/link";
import { PageShell, Section } from "@marketing/components/page-shell";
import { Code } from "@marketing/components/post-shell";

export const metadata: Metadata = {
  title: "Integrations",
  description: "Add MotionLens to Claude Code, Cursor, Windsurf, Codex, VS Code and Zed. One MCP server, no account needed.",
  alternates: { canonical: "/integrations" },
};

const JSON_CFG = `{
  "mcpServers": {
    "motionlens": {
      "command": "npx",
      "args": ["-y", "motionlens-mcp"]
    }
  }
}`;

const CLIENTS: { name: string; icons: string[]; where: string; code: string }[] = [
  { name: "Claude Code", icons: ["claude"], where: "Run in your terminal.", code: "claude mcp add motionlens -- npx -y motionlens-mcp" },
  { name: "Codex", icons: ["openai"], where: "Run in your terminal.", code: "codex mcp add motionlens -- npx -y motionlens-mcp" },
  {
    name: "Cursor and Windsurf",
    icons: ["cursor", "windsurf"],
    where: "Add to ~/.cursor/mcp.json or ~/.codeium/windsurf/mcp_config.json. Claude Desktop takes the same.",
    code: JSON_CFG,
  },
  {
    name: "VS Code with Copilot",
    icons: ["githubcopilot"],
    where: "Add to .vscode/mcp.json in your project.",
    code: `{
  "servers": {
    "motionlens": { "command": "npx", "args": ["-y", "motionlens-mcp"] }
  }
}`,
  },
  {
    name: "Zed",
    icons: ["zedindustries"],
    where: "Add to your Zed settings.json.",
    code: `{
  "context_servers": {
    "motionlens": { "command": "npx", "args": ["-y", "motionlens-mcp"] }
  }
}`,
  },
];

const TOOLS: [string, string, string][] = [
  ["measure_url", "Nothing", "Exact start, duration, easing, stagger and from → to for everything that moves on a page."],
  ["compare_urls", "Nothing", "Measures a reference page and yours the same way, and lists every difference."],
  ["analyze_url", "A model key", "The same, plus a written spec, storyboard frames and code."],
  ["analyze_video", "A model key", "The spec, storyboard and code from a recording on disk."],
];

export default function Page() {
  return (
    <PageShell
      title="Works where you build."
      tone="One MCP server, every agent."
      intro="Add MotionLens once and your agent can measure any page, including localhost, before it writes a line of motion. No account needed."
      frame={2}
    >
      <Section title="Add it to your agent">
        <div className="flex flex-col">
          {CLIENTS.map((c) => (
            <div key={c.name} className="flex min-w-0 flex-col gap-3 border-t border-border py-7">
              <div className="flex items-center gap-3">
                <span className="flex -space-x-1.5">
                  {c.icons.map((i) => (
                    <span key={i} className="grid size-8 place-items-center rounded-[9px] bg-white shadow-[0_0_0_1px_rgb(15_23_80/0.08)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/agents/${i}.svg`} alt="" className="size-[18px]" />
                    </span>
                  ))}
                </span>
                <h3 className="text-[18px] font-medium tracking-[-0.015em] text-foreground">{c.name}</h3>
              </div>
              <p className="text-[15px] text-muted-foreground">{c.where}</p>
              <Code>{c.code}</Code>
            </div>
          ))}
        </div>
        <p>
          Node 20 or newer. Pages open in your own Chrome, headless and with a clean profile. Any other client
          that runs a local command takes the same JSON as Cursor.
        </p>
      </Section>

      <Section title="What your agent can call">
        <div className="overflow-hidden rounded-[16px] shadow-[0_0_0_1px_rgb(15_23_80/0.08)]">
          {TOOLS.map(([name, needs, what]) => (
            <div key={name} className="grid grid-cols-1 gap-1 border-t border-border px-5 py-4 first:border-t-0 sm:grid-cols-[150px_110px_1fr] sm:gap-4">
              <code className="font-mono text-[14px] text-foreground">{name}</code>
              <span className="text-[14px] text-muted-foreground">{needs}</span>
              <span className="text-[15px] leading-[1.6]">{what}</span>
            </div>
          ))}
        </div>
        <p>
          The URL tools work on <code className="font-mono text-[14px] text-foreground">localhost</code> and can
          film a load, a scroll, a hover or a click.
        </p>
      </Section>

      <Section title="Use your own model key">
        <p>
          To analyze videos and get code on your machine, add a key. A free Gemini key works within its daily
          limit; Anthropic, OpenAI and OpenRouter keys work too.
        </p>
        <Code>{"claude mcp add motionlens --env GEMINI_API_KEY=your_key -- npx -y motionlens-mcp"}</Code>
        <p>
          Prefer the hosted engine? Make an API key on the <Link href="/mcp">MCP page</Link> and connect over HTTP.
          The <Link href="/docs#mcp">docs</Link> have every option.
        </p>
      </Section>
    </PageShell>
  );
}
