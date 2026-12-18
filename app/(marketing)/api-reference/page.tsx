import type { Metadata } from "next";
import Link from "next/link";
import { PageShell, Section } from "@marketing/components/page-shell";

export const metadata: Metadata = {
    title: "API Reference",
    description:
        "The MotionLens hosted MCP tools and REST API: parameters, defaults, what they return, error codes and a copy-paste curl example.",
};

function Param({
    name,
    type,
    required,
    children,
}: {
    name: string;
    type: string;
    required?: boolean;
    children: React.ReactNode;
}) {
    return (
        <div className="border-b border-border py-3 last:border-b-0">
            <div className="flex flex-wrap items-baseline gap-2">
                <code className="font-mono text-[13px] font-medium text-foreground">
                    {name}
                </code>
                <span className="font-mono text-[11px] text-muted-foreground">{type}</span>
                {required && (
                    <span className="rounded bg-[#2A48F0]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#2A48F0]">
                        required
                    </span>
                )}
            </div>
            <p className="mt-1 text-[14px] leading-relaxed text-muted-foreground">
                {children}
            </p>
        </div>
    );
}

const pre =
    "overflow-x-auto rounded-lg border border-border bg-[#0b0b0c] p-4 font-mono text-[12px] leading-relaxed text-neutral-300";
const box = "mt-2 rounded-lg border border-border bg-card/50 px-4";
const link = "font-medium text-[#2A48F0] hover:underline";

const ERRORS: [number, string, string][] = [
    [400, "No video uploaded, the clip can't be read, or it is longer than the mode allows (30s standard, 10s precision).", "Fix the request. Nothing was charged."],
    [401, "The key is missing, wrong or revoked.", "Make a new key on the MCP page."],
    [402, "Not enough credits for this mode (standard 2, precision 3).", "Top up, or use standard mode."],
    [403, "The clipKey was not made by your key.", "Use the key returned by /api/clip-upload-url."],
    [500, "The engine failed while running.", "Credits are refunded. Try again."],
    [503, "The engine is busy.", "Credits are refunded. Try again in a few minutes."],
];

export default function ApiReferencePage() {
    return (
        <PageShell
            plain
            eyebrow="API Reference"
            title="Hosted MCP and REST API"
            intro="Use these when you want MotionLens to run the analysis for you on your account. Every call is authenticated with a key from the MCP page (mlk_…), sent as Authorization: Bearer or x-api-key. To run everything on your own machine with your own model key, use the motionlens-mcp npm package instead."
        >
            <Section title="Connect">
                <pre className={pre}>{`claude mcp add --transport http motionlens https://motionlens.dev/api/mcp \\
  --header "Authorization: Bearer mlk_your_key"`}</pre>
                <p>
                    Streamable HTTP only. Any MCP client that can send a header works. The
                    local package and its tools (<code>measure_url</code>,{" "}
                    <code>compare_urls</code>, <code>analyze_url</code>,{" "}
                    <code>analyze_video</code>) are documented in its{" "}
                    <a href="https://www.npmjs.com/package/motionlens-mcp" className={link}>
                        README
                    </a>
                    .
                </p>
            </Section>

            <Section title="analyze_url">
                <p>
                    Opens the page in a headless browser, films it, and reads the real
                    durations, easings, delays and staggers from the running page. Rows under{" "}
                    <code>measured</code> come from the page itself; everything else is read
                    from the film. Spends credits (standard 2, precision 3). Takes 1–3 minutes.
                </p>
                <div className={box}>
                    <Param name="url" type="string" required>
                        The page to record, e.g. <code>https://linear.app</code>. Public
                        addresses only.
                    </Param>
                    <Param name="interaction" type="enum">
                        <code>load</code> (default), <code>scroll</code>, <code>hover</code> or{" "}
                        <code>click</code>.
                    </Param>
                    <Param name="selector" type="string">
                        The element to hover or click.
                    </Param>
                    <Param name="viewport" type="enum">
                        <code>desktop</code> (1440×900, default) or <code>mobile</code> (390×844).
                    </Param>
                    <Param name="seconds" type="number">
                        Recording length, 3–30.
                    </Param>
                    <Param name="mode" type="enum">
                        <code>standard</code> (default) or <code>precision</code> (more passes,
                        clips up to 10s).
                    </Param>
                    <Param name="context" type="string">
                        What to focus on, e.g. <code>only the hero cards</code>. Up to 500
                        characters.
                    </Param>
                </div>
            </Section>

            <Section title="analyze_clip">
                <p>
                    Analyzes a video from a link, or a file on your machine that you uploaded
                    with <code>upload_clip</code>. Give one of the two.
                </p>
                <div className={box}>
                    <Param name="video_url" type="string">
                        A direct https link to the file (mp4, mov or webm), not a page.
                    </Param>
                    <Param name="clip_key" type="string">
                        The key <code>upload_clip</code> returned, once its upload command has run.
                    </Param>
                    <Param name="mode / context" type="—">
                        Same as <code>analyze_url</code>.
                    </Param>
                </div>
            </Section>

            <Section title="upload_clip">
                <p>
                    Returns a one-time upload link for a video on your machine (mp4, mov, webm or
                    m4v, up to 80 MB), a <code>curl</code> command that uploads it, and the{" "}
                    <code>clip_key</code> to pass to <code>analyze_clip</code>. The link works for 15
                    minutes. Free.
                </p>
                <div className={box}>
                    <Param name="file_name" type="string" required>
                        The file&apos;s name, e.g. <code>hover.mp4</code>.
                    </Param>
                </div>
            </Section>

            <Section title="get_analysis and list_analyses">
                <p>
                    <code>list_analyses</code> returns your recent runs (id, title, mode,
                    date). <code>get_analysis</code> takes an <code>id</code> and returns the
                    full Motion Blueprint and any code you generated. Both are free.
                </p>
            </Section>

            <Section title="Response">
                <p>Both analyze tools return:</p>
                <pre className={pre}>{`{
  "analysis_id": "6f1c…",
  "open_in_dashboard": "https://motionlens.dev/dashboard?a=6f1c…",
  "blueprint": {
    "summary": "…",
    "timeline": [ … ],
    "measured": [ { "element", "property", "from", "to", "start_ms",
                    "duration_ms", "easing", "stagger_ms", "count" } ],
    "agent_prompt": "…"
  }
}`}</pre>
                <p>
                    See the{" "}
                    <Link href="/docs" className={link}>
                        Documentation
                    </Link>{" "}
                    for every Blueprint field.
                </p>
            </Section>

            <Section title="REST: analyze a file with curl">
                <p>
                    Three calls: get an upload link, upload the file to it, then start the
                    analysis. The answer is a stream of JSON lines: the Blueprint first, then
                    the storyboard frames.
                </p>
                <pre className={pre}>{`KEY=mlk_your_key
API=https://motionlens.dev/api

# 1. Get an upload link (valid for 15 minutes)
RES=$(curl -s -X POST $API/clip-upload-url \\
  -H "Authorization: Bearer $KEY" \\
  -H "content-type: application/json" -d '{"name":"hero.mp4"}')
URL=$(echo "$RES" | jq -r .url)
CLIP=$(echo "$RES" | jq -r .key)

# 2. Upload the file
curl -s -X PUT "$URL" -H "content-type: video/mp4" --data-binary @hero.mp4

# 3. Analyze. Prints {"type":"blueprint",…} then {"type":"frames",…}
curl -sN -X POST $API/analyze \\
  -H "Authorization: Bearer $KEY" \\
  -F clipKey="$CLIP" -F mode=standard -F context="the card hover"`}</pre>
            </Section>

            <Section title="Errors">
                <p>
                    Errors come back as <code>{`{"error": "…"}`}</code> with one of these
                    status codes. If a run fails after credits were taken, they are refunded
                    before the error is sent.
                </p>
                <div className={box}>
                    {ERRORS.map(([code, what, fix]) => (
                        <div key={code} className="grid grid-cols-[3rem_1fr] gap-3 border-b border-border py-3 last:border-b-0">
                            <code className="font-mono text-[13px] font-medium text-foreground">{code}</code>
                            <p className="text-[14px] leading-relaxed text-muted-foreground">
                                {what} <span className="text-foreground">{fix}</span>
                            </p>
                        </div>
                    ))}
                </div>
            </Section>

            <Section title="Limits">
                <p>
                    <code>analyze_clip</code> takes files up to 80 MB. Need more throughput? Write to{" "}
                    <a href="mailto:support@motionlens.dev" className={link}>
                        support@motionlens.dev
                    </a>
                    .
                </p>
            </Section>
        </PageShell>
    );
}
