import type { Metadata } from "next";
import Link from "next/link";
import { DocsShell, DocsTable, type DocsSection } from "@marketing/components/docs-shell";
import { CopyCommand } from "@marketing/components/landing/client-bits";

export const metadata: Metadata = {
  title: "Documentation",
  description:
    "How to measure a live page or a recording with MotionLens, what a Motion Blueprint contains, code export, the MCP server and running it yourself.",
  alternates: { canonical: "/docs" },
};

const SECTIONS: DocsSection[] = [
  { id: "start", title: "Quick start" },
  { id: "live", title: "Measure a live page" },
  { id: "recording", title: "Measure a recording" },
  { id: "blueprint", title: "What you get back" },
  { id: "code", title: "Code export" },
  { id: "mcp", title: "Use it from your editor" },
  { id: "credits", title: "Credits and accounts" },
  { id: "self-host", title: "Run it yourself" },
];

const HOSTED = `claude mcp add --transport http motionlens https://motionlens.dev/api/mcp \\
  --header "Authorization: Bearer YOUR_API_KEY"`;
const LOCAL = `claude mcp add motionlens --env MOTIONLENS_API_KEY=YOUR_API_KEY \\
  -- npx -y motionlens-mcp`;
const SELF = `git clone https://github.com/Prabhas249/motionlens
cd motionlens && npm install
cp .env.local.example .env.local   # add GEMINI_API_KEY
npm run dev                        # http://localhost:3000`;

const BLUEPRINT = `{
  "summary": "one plain sentence",
  "trigger": "load | scroll | hover | tap | other",
  "timeline": [{ "t": "0.85s", "event": "the app screenshot rises in" }],
  "motion": [{
    "element": "app screenshot", "change": "slide + fade + blur",
    "from": "translateY(48px), blur(6px)", "to": "none",
    "start_ms": 850, "duration_ms": 1600,
    "easing": "cubic-bezier(0.23, 1, 0.32, 1)", "stagger_ms": 0
  }],
  "measured": [{
    "element": "div.frame", "source": "css-animation",
    "property": "translate", "from": "0px 48px", "to": "none",
    "start_ms": 850, "duration_ms": 1600,
    "easing": "cubic-bezier(0.23, 1, 0.32, 1)", "iterations": 1
  }],
  "feel": ["calm", "premium"],
  "blind_spots": ["what the film could not show"],
  "agent_prompt": "ready-to-paste instructions for a coding agent",
  "confidence": "high | medium | low"
}`;

export default function DocsPage() {
  return (
    <DocsShell
      title="MotionLens docs"
      intro="Measure any UI animation, from a live page or a screen recording, and hand the exact timings to your AI agent. Everything here works without an account."
      sections={SECTIONS}
    >
      <section>
        <h2 id="start">Quick start</h2>
        <ol>
          <li>
            Open the <Link href="/dashboard">dashboard</Link>. No account needed: without one you get a few free runs a day, saved in your browser.
          </li>
          <li>
            Paste a page address, like <code>linear.app</code>, and press <strong>Measure</strong>. Or drop a screen
            recording below the field.
          </li>
          <li>
            In about a minute you get the measured timings, a storyboard and a prompt. Copy the prompt or export code
            for your agent.
          </li>
        </ol>
        <p>Runs without an account are saved in that browser and listed under History. Sign in with Google to keep your history on every device and make an API key.</p>
      </section>

      <section>
        <h2 id="live">Measure a live page</h2>
        <p>
          MotionLens opens the page in a real browser, films it, and reads the animations from the running code while
          they play. These numbers are exact, not estimated.
        </p>
        <DocsTable
          head={["What it reads", "Examples"]}
          rows={[
            ["CSS animations", <code key="a">@keyframes</code>],
            ["CSS transitions", <code key="t">transition: transform 300ms …</code>],
            ["Web Animations API", <code key="w">element.animate()</code>],
            ["Styles a script changes frame by frame", "GSAP, Framer Motion, hand-written requestAnimationFrame"],
          ]}
        />
        <h3>What to film</h3>
        <ul>
          <li>
            <strong>Page load</strong>: the entrance and anything that plays on its own.
          </li>
          <li>
            <strong>Scroll</strong>: scrolls slowly down the page to catch reveals.
          </li>
          <li>
            <strong>Hover</strong> and <strong>Click</strong>: on the element you name with a CSS selector, like{" "}
            <code>nav a:first-child</code>.
          </li>
        </ul>
        <p>
          Desktop films at 1440×900, Phone at 390×844. Only public pages can be measured. Motion drawn on a canvas or in
          WebGL has no code to read, so it is estimated from the film and marked that way.
        </p>
      </section>

      <section>
        <h2 id="recording">Measure a recording</h2>
        <p>
          For apps and prototypes you can&apos;t link to. Drop an mp4, mov or webm: up to 30 seconds in Standard, 10 in
          Precision. A model watches the film frame by frame and writes the timings it sees. These are careful
          estimates, and each analysis says how confident it is and what it could not see.
        </p>
        <p>Tip: record at 60 fps, crop to the part that moves, and keep the cursor still.</p>
      </section>

      <section>
        <h2 id="blueprint">What you get back</h2>
        <p>
          Every run returns a Motion Blueprint: a summary, a timeline, each moving element with its timings, a storyboard
          of key frames and a prompt for your agent. From a live page it also carries <code>measured</code>: the rows
          read from the code, which your agent should prefer over estimates.
        </p>
        <pre className="mt-5 overflow-x-auto rounded-[14px] bg-[#0B0B0C] p-5 font-mono text-[13px] leading-[1.7] text-[#e8e8e6]">
          {BLUEPRINT}
        </pre>
        <p>An easing written with ≈ in front is the closest standard curve to a motion that has no single easing.</p>
      </section>

      <section>
        <h2 id="code">Code export</h2>
        <p>
          Any analysis can be turned into <strong>Framer Motion</strong>, <strong>CSS</strong>, <strong>GSAP</strong>,{" "}
          <strong>Tailwind</strong> or <strong>React Native</strong> (Reanimated). The timings come from the Blueprint,
          and every export keeps a reduced-motion path. Code export is free.
        </p>
      </section>

      <section>
        <h2 id="mcp">Use it from your editor</h2>
        <p>
          MotionLens is an MCP server, so Claude Code, Cursor, Windsurf, Codex and other agents can call it directly.
          Make a key under <strong>MCP</strong> in the app (sign in first), then connect:
        </p>
        <div className="mt-5 space-y-3">
          <CopyCommand label="Hosted, nothing to install" command={HOSTED} />
          <CopyCommand label="Local, for stdio editors or files on disk" command={LOCAL} />
        </div>
        <DocsTable
          head={["Tool", "What it does"]}
          rows={[
            [<code key="u">analyze_url</code>, "Films a page and reads its real timings. Takes url, interaction, selector, viewport, seconds, mode, context."],
            [<code key="c">analyze_clip</code>, "Analyzes a video from a direct file URL, or a file you uploaded with upload_clip. Up to 80 MB."],
            [<code key="p">upload_clip</code>, "Gives a one-time upload command for a video on your machine. Free."],
            [<code key="g">get_analysis</code>, "Opens a saved analysis by id."],
            [<code key="l">list_analyses</code>, "Lists your recent analyses."],
          ]}
        />
        <p>
          Then just ask: <em>“measure the hero on linear.app and rebuild it in our landing page.”</em> Parameters and
          responses are in the <Link href="/api-reference">API reference</Link>.
        </p>
      </section>

      <section>
        <h2 id="credits">Credits and accounts</h2>
        <DocsTable
          head={["", "Cost"]}
          rows={[
            ["Standard analysis", "2 credits"],
            ["Precision analysis (deeper, clips up to 10s)", "3 credits"],
            ["Filming a page, code export, chat", "Free"],
          ]}
        />
        <p>
          Without an account you get a few free runs a day, kept in your browser. New accounts start with 5 credits and keep their history everywhere. Pro is $9 a month for 150, Studio $19 for 300. If a run fails,
          its credits come back on their own. See <Link href="/#pricing">pricing</Link>.
        </p>
      </section>

      <section>
        <h2 id="self-host">Run it yourself</h2>
        <p>
          MotionLens is MIT licensed. The recorder, the engine and the MCP server are in{" "}
          <a href="https://github.com/Prabhas249/motionlens">one repo</a>. You need a Gemini key; Claude, OpenAI and
          OpenRouter keys are optional, and <code>MOTIONLENS_MODELS</code> sets the order to try them in.
        </p>
        <div className="mt-5">
          <CopyCommand label="Terminal" command={SELF} />
        </div>
      </section>
    </DocsShell>
  );
}
