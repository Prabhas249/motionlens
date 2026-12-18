// What shipped, in plain words, from the merged pull requests on GitHub.
export type Release = { date: string; title: string; items: { text: string; pr?: number }[] };

export const RELEASES: Release[] = [
  {
    date: "2026-12-18",
    title: "Measure without an account",
    items: [
      { text: "Shorter timing tables: four sides changing alike read as one shorthand row, numbered siblings fold together, and a scatter of elements landing on different values reads as one row with a range.", pr: 64 },
      { text: "Storyboards come back sooner: a model that stalls on a small step is passed over after 10 seconds instead of 35, and one that stalled once is asked last for the rest of the run.", pr: 63 },
      { text: "GSAP and other script-driven motion reads its true start: from values, durations and staggers now match what the code asked for, and pages animated only by script are no longer missed.", pr: 62 },
      { text: "When a page has animations that only play on scroll, the run says how many and suggests Scroll. Custom properties a script animates are measured too.", pr: 61 },
      { text: "Measuring a page shows its exact timings as soon as filming ends, with a copy button, while the blueprint is still being written.", pr: 56 },
      { text: "Running the same clip with the same settings again returns your earlier analysis instantly, and spends no credits.", pr: 55 },
      { text: "The hosted MCP analyzes a video on your machine: upload_clip gives a one-line upload, analyze_clip takes its key.", pr: 54 },
      { text: "Filming a live page from motionlens.dev works again: the server's browser films every frame instead of one.", pr: 53 },
      { text: "A new mark: a bouncing ball whose path is our m, drawn with real gravity. It is also the loading state.", pr: 45 },
      { text: "Run an analysis with no sign-in. Your runs are saved in your own browser and listed in History.", pr: 42 },
      { text: "A new home page: the real app measuring linear.app, standing in Muybridge's 1878 horse plate.", pr: 39 },
      { text: "Every section of the site shows a working piece of the product instead of a feature card.", pr: 40 },
      { text: "Docs rewritten around how MotionLens works today, with the real MCP tools.", pr: 35 },
      { text: "A new mark: the easing curve linear.app's screenshot actually uses.", pr: 33 },
      { text: "Clearer composer, a working theme toggle, and pages that fit a phone.", pr: 36 },
      { text: "Measure a live page from the dashboard, with a run status that only ticks real steps.", pr: 28 },
      { text: "Results lead with measured timings; estimates are marked as estimates.", pr: 29 },
      { text: "The gallery filters by motion type and mode.", pr: 25 },
      { text: "compare_urls in the MCP: measure a reference page and yours, and list every difference.", pr: 21 },
      { text: "Play generated code in a sandboxed live preview.", pr: 19 },
    ],
  },
  {
    date: "2026-12-17",
    title: "Engine v2 and exact timings",
    items: [
      { text: "Read exact durations, easings, delays and staggers from a running page, and film scroll, hover and click.", pr: 15 },
      { text: "Engine v2: newer models, and Gemini, Anthropic, OpenAI or OpenRouter keys.", pr: 14 },
      { text: "Code export on engine v2 for Framer Motion, CSS, GSAP, Tailwind and React Native, with the exact timings.", pr: 16 },
      { text: "A motion timeline, Markdown and JSON export, and timestamps on every storyboard frame.", pr: 17 },
      { text: "The MCP runs without an account, and measures pages without any key.", pr: 18 },
    ],
  },
  {
    date: "2026-12-14",
    title: "Open source, properly",
    items: [
      { text: "Generated code now includes a reduced-motion branch." },
      { text: "Quick start, configs for every MCP client, and a path for contributors in the README.", pr: 11 },
      { text: "Issue and PR templates, a changelog and a roadmap." },
    ],
  },
  {
    date: "2026-11-09",
    title: "Safety and billing fixes",
    items: [
      { text: "Every URL we open for you is checked to be a public page first." },
      { text: "API keys, quotas and revokes are scoped to their owner." },
      { text: "Deleting an account also deletes its stored clips and storyboards." },
      { text: "Keyboard-reachable upload, touch-safe press states, and motion that respects reduced motion." },
    ],
  },
  {
    date: "2026-07-02",
    title: "The MCP server and the gallery",
    items: [
      { text: "A remote MCP server with API keys, so agents can measure for you." },
      { text: "analyze_url: film any live site on the server and analyze it." },
      { text: "A public gallery of real analyses, and the blog." },
      { text: "Storyboard frames enlarge on click, and callouts can be turned off." },
    ],
  },
  {
    date: "2026-06-24",
    title: "First release",
    items: [
      { text: "Drop a screen recording, get a motion spec, a storyboard and code. Plus an MCP server for Claude Code." },
    ],
  },
];
