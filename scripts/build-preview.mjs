// Bundles the libraries generated code may import into public/preview/, for lib/preview.ts.
import { copyFile, mkdir } from "node:fs/promises";
import { build } from "esbuild";

await mkdir("public/preview", { recursive: true });
await build({
  stdin: {
    contents: `
      import * as React from "react";
      import * as jsx from "react/jsx-runtime";
      import * as ReactDOM from "react-dom";
      import * as client from "react-dom/client";
      import * as motion from "motion/react";
      import * as gsapModule from "gsap";
      import * as scroll from "gsap/ScrollTrigger";
      import * as gsapReact from "@gsap/react";
      import * as clsx from "clsx";
      import * as merge from "tailwind-merge";
      window.gsap = gsapModule.gsap;
      window.ScrollTrigger = scroll.ScrollTrigger;
      // Marked as ES modules so default imports resolve to the default export.
      const es = (m) => ({ ...m, __esModule: true });
      window.__libraries = {
        react: es(React), "react/jsx-runtime": es(jsx), "react-dom": es(ReactDOM), "react-dom/client": es(client),
        "motion/react": es(motion), "framer-motion": es(motion),
        gsap: es(gsapModule), "gsap/ScrollTrigger": es(scroll), "@gsap/react": es(gsapReact),
        clsx: es(clsx), "tailwind-merge": es(merge),
      };`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  minify: true,
  format: "iife",
  target: "es2022",
  define: { "process.env.NODE_ENV": '"production"' },
  outfile: "public/preview/libraries.js",
});
await copyFile("node_modules/@tailwindcss/browser/dist/index.global.js", "public/preview/tailwind.js");
