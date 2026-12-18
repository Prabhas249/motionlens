// Turns generated code into one HTML page that plays it. The page is meant for an
// <iframe sandbox="allow-scripts"> (no allow-same-origin), so it can't touch the site,
// its cookies or its storage, and its CSP blocks network calls. The libraries are our own
// bundle (scripts/build-preview.mjs), loaded from `origin`.

const LIBRARIES = [
  "react",
  "react/jsx-runtime",
  "react-dom",
  "react-dom/client",
  "motion/react",
  "framer-motion",
  "gsap",
  "gsap/ScrollTrigger",
  "@gsap/react",
  "clsx",
  "tailwind-merge",
];

// Generated HTML pages may load GSAP from one of these.
const CDNS = "https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://unpkg.com";

// For `import gsap from "gsap"` inside a plain HTML page.
const GSAP_IMPORTS = {
  gsap: "data:text/javascript,export const gsap=window.gsap;export default gsap",
  "gsap/ScrollTrigger": "data:text/javascript,export const ScrollTrigger=window.ScrollTrigger;export default ScrollTrigger",
};

// Goes first in the page, so a failure anywhere after it is reported to the parent.
const headFor = (origin: string) => {
  const csp = [
    "default-src 'none'",
    `script-src 'unsafe-inline' data: ${origin} ${CDNS}`,
    "style-src 'unsafe-inline' https:",
    "img-src data: blob: https:",
    "media-src data: blob: https:",
    "font-src data: https:",
  ].join("; ");
  return (
    `<meta http-equiv="Content-Security-Policy" content="${csp}">` +
    `<script>(()=>{const say=(m)=>parent.postMessage({motionlensPreview:String(m)},"*");` +
    `addEventListener("error",(e)=>e.message&&say(e.message));` +
    `addEventListener("unhandledrejection",(e)=>say(e.reason?.message??e.reason))})()</script>` +
    `<style>*{scrollbar-width:none}*::-webkit-scrollbar{display:none}</style>`
  );
};

const INCOMPLETE = "This code isn't a complete component, so it can't play on its own.";

export type Preview = { html: string } | { reason: string };

const inScript = (js: string) => js.replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--");

export async function buildPreview(code: string, origin: string): Promise<Preview> {
  const source = code.trim();
  const libraries = `<script src="${origin}/preview/libraries.js"></script>`;
  if (!source) return { reason: "There's no code to play yet." };
  if (/from\s+["']react-native/.test(source)) return { reason: "React Native runs on a phone, so it can't play here." };

  if (source.startsWith("<")) {
    const ownGsap = /\bgsap\b/.test(source) && !/src=["'][^"']*gsap/i.test(source);
    const head =
      headFor(origin) +
      (ownGsap ? `<script type="importmap">${JSON.stringify({ imports: GSAP_IMPORTS })}</script>${libraries}` : "");
    const html = /<head[^>]*>/i.test(source)
      ? source.replace(/<head[^>]*>/i, (tag) => tag + head)
      : /^<!doctype[^>]*>/i.test(source)
        ? source.replace(/^<!doctype[^>]*>/i, (tag) => tag + head)
        : `<!doctype html>${head}${source}`;
    return { html };
  }

  const { transform } = await import("sucrase");
  let js: string;
  try {
    js = transform(source, { transforms: ["typescript", "jsx", "imports"], jsxRuntime: "automatic", production: true }).code;
  } catch {
    return { reason: INCOMPLETE };
  }
  const missing = [...js.matchAll(/\brequire\(["']([^"']+)["']\)/g)].map((m) => m[1]).find((name) => !LIBRARIES.includes(name));
  if (missing) return { reason: `This code uses ${missing}, which the preview doesn't include.` };

  // Nothing exported: take the last component in the file, which is the one using the others.
  const last = [...js.matchAll(/^(?:function|const|class)\s+([A-Z]\w*)/gm)].at(-1)?.[1];
  if (!last && js.includes("_jsxruntime") && !/\bexports\b/.test(js)) return { reason: INCOMPLETE };
  return {
    html:
      `<!doctype html><html><head><meta charset="utf-8">${headFor(origin)}${libraries}` +
      (/\bclassName:/.test(js) ? `<script src="${origin}/preview/tailwind.js"></script>` : "") +
      `<style>body{margin:0}</style></head><body><div id="root"></div><script>` +
      inScript(
        `const __load=(name)=>__libraries[name];` +
          `const __exports=((require,exports,module)=>{${js}\n;` +
          `return Object.keys(exports).length?exports:${last ? `{default:${last}}` : "{}"}})(__load,{},{});` +
          `const __View=__exports.default??Object.entries(__exports).find(([k,v])=>/^[A-Z]/.test(k)&&typeof v==="function")?.[1];` +
          `if(__View)__load("react-dom/client").createRoot(document.getElementById("root")).render(__load("react").createElement(__View))`,
      ) +
      `</script></body></html>`,
  };
}
