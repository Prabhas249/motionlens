// Synthetic UI animations whose exact answer is known. Each is rendered frame by frame
// by seeking the Web Animations clock, so the clip's timing is exact by construction.
export type Truth = {
  /** words that identify this element in a blueprint's motion[].element */
  match: RegExp;
  /** acceptable motion[].change values */
  change: string[];
  start: number;
  duration: number;
  bezier: [number, number, number, number];
  stagger?: number;
};
export type Fixture = { name: string; ms: number; html: string; truth: Truth[] };

const page = (css: string, body: string) => `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}body{width:960px;height:600px;overflow:hidden;background:#f6f6f4;font:500 18px Helvetica,Arial;color:#111}
${css}</style>${body}`;

const EASE_OUT: Truth["bezier"] = [0.16, 1, 0.3, 1];
const IN_OUT: Truth["bezier"] = [0.65, 0, 0.35, 1];
const OVERSHOOT: Truth["bezier"] = [0.34, 1.56, 0.64, 1];
const LINEAR: Truth["bezier"] = [0, 0, 1, 1];
const b = (v: Truth["bezier"]) => `cubic-bezier(${v.join(",")})`;

export const FIXTURES: Fixture[] = [
  {
    name: "hero-stagger",
    ms: 2600,
    html: page(
      `h1{position:absolute;left:80px;top:90px;font-size:56px;animation:up 700ms ${b(EASE_OUT)} 300ms both}
       .card{position:absolute;top:260px;width:240px;height:220px;border-radius:20px;background:#2a48f0;animation:pop 500ms ${b(EASE_OUT)} both}
       @keyframes up{from{opacity:0;transform:translateY(40px)}}
       @keyframes pop{from{opacity:0;transform:translateY(60px)}}`,
      `<h1>Ship motion faster</h1>${[0, 1, 2].map((i) => `<div class="card" style="left:${80 + i * 270}px;animation-delay:${900 + i * 120}ms"></div>`).join("")}`,
    ),
    truth: [
      { match: /head|title|text|h1/i, change: ["slide", "fade"], start: 300, duration: 700, bezier: EASE_OUT },
      { match: /card|tile|square|rect/i, change: ["slide", "fade"], start: 900, duration: 500, bezier: EASE_OUT, stagger: 120 },
    ],
  },
  {
    name: "modal-spring",
    ms: 2400,
    html: page(
      `.bg{position:absolute;inset:0;display:grid;grid-template-columns:repeat(3,1fr);gap:24px;padding:40px;animation:blur 300ms ${b(IN_OUT)} 500ms both}
       .bg i{background:#ffb36b;border-radius:16px}
       .modal{position:absolute;left:280px;top:170px;width:400px;height:260px;border-radius:24px;background:#111;color:#fff;display:grid;place-items:center;font-size:26px;animation:in 450ms ${b(OVERSHOOT)} 600ms both}
       @keyframes blur{from{filter:blur(0);opacity:1}to{filter:blur(12px);opacity:.5}}
       @keyframes in{from{opacity:0;transform:scale(.6)}}`,
      `<div class="bg">${"<i></i>".repeat(6)}</div><div class="modal">Delete file?</div>`,
    ),
    truth: [
      { match: /back|grid|tile|card|content/i, change: ["blur", "fade"], start: 500, duration: 300, bezier: IN_OUT },
      { match: /modal|dialog|pop/i, change: ["scale", "fade"], start: 600, duration: 450, bezier: OVERSHOOT },
    ],
  },
  {
    name: "tab-and-panel",
    ms: 2400,
    html: page(
      `.bar{position:absolute;left:180px;top:60px;width:600px;height:64px;border-radius:32px;background:#e3e3df}
       .pill{position:absolute;left:6px;top:6px;width:194px;height:52px;border-radius:26px;background:#0a8f5b;animation:move 350ms ${b(IN_OUT)} 700ms both}
       .panel{position:absolute;left:180px;top:170px;width:600px;height:340px;border-radius:20px;background:#fff;border:2px solid #ddd;display:grid;place-items:center;font-size:30px;animation:swap 600ms ${b(EASE_OUT)} 850ms both}
       @keyframes move{to{transform:translateX(394px)}}
       @keyframes swap{from{opacity:0;transform:translateX(120px)}}`,
      `<div class="bar"><div class="pill"></div></div><div class="panel">Monthly report</div>`,
    ),
    truth: [
      { match: /pill|indicator|tab|highlight|green/i, change: ["slide"], start: 700, duration: 350, bezier: IN_OUT },
      { match: /panel|content|card|report/i, change: ["slide", "fade"], start: 850, duration: 600, bezier: EASE_OUT },
    ],
  },
  {
    name: "toast-progress",
    ms: 3000,
    html: page(
      `.toast{position:absolute;left:300px;top:40px;width:360px;height:90px;border-radius:18px;background:#1b1b1f;color:#fff;padding:24px;animation:drop 400ms ${b(OVERSHOOT)} 400ms both}
       .bar{position:absolute;left:130px;top:340px;width:700px;height:22px;border-radius:11px;background:#ddd;overflow:hidden}
       .fill{height:100%;background:#e5484d;transform-origin:left;animation:fill 1500ms ${b(LINEAR)} 1000ms both}
       @keyframes drop{from{transform:translateY(-150px)}}
       @keyframes fill{from{transform:scaleX(0)}}`,
      `<div class="toast">Upload started</div><div class="bar"><div class="fill"></div></div>`,
    ),
    truth: [
      { match: /toast|notif|banner|alert/i, change: ["slide"], start: 400, duration: 400, bezier: OVERSHOOT },
      { match: /progress|bar|fill/i, change: ["scale", "slide"], start: 1000, duration: 1500, bezier: LINEAR },
    ],
  },
];
