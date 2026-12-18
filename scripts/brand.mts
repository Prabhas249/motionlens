// Writes every brand file in public/brand (and the favicon) from the geometry in lib/brand.ts.
// Run: npm run brand (.mts for top-level await)
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { BRAND, markInner, markSvg } from "../lib/brand";

const OUT = "public/brand";

/** A field of colour with the 64-unit mark drawn `size` wide with its top-left at (x, y). */
function field(w: number, h: number, bg: string, color: string, size: number, x: number, y: number) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${bg}"/><g transform="translate(${x} ${y}) scale(${size / 64})">${markInner(color)}</g></svg>`;
}
const centred = (w: number, h: number, bg: string, color: string, share: number) => {
  const s = Math.min(w, h) * share;
  return field(w, h, bg, color, s, (w - s) / 2, (h - s) / 2);
};

const svgs: Record<string, string> = {
  "mark-ink.svg": markSvg({ color: BRAND.ink }),
  "mark-white.svg": markSvg({ color: BRAND.white }),
  "mark-blue.svg": markSvg({ color: BRAND.blue }),
  "app-icon.svg": markSvg({ square: true, color: BRAND.white, bg: BRAND.blue }),
};
const pngs: Record<string, string> = {
  "app-icon-1024.png": centred(1024, 1024, BRAND.blue, BRAND.white, 0.62),
  "avatar.png": centred(800, 800, BRAND.blue, BRAND.white, 0.56),
  "avatar-ink.png": centred(800, 800, BRAND.ink, BRAND.white, 0.56),
  // Big and right of centre: the X profile picture covers the bottom-left corner.
  "x-header.png": field(1500, 500, BRAND.blue, BRAND.white, 380, 1500 - 380 - 170, 60),
  "linkedin-cover.png": field(1584, 396, BRAND.blue, BRAND.white, 300, 1584 - 300 - 170, 48),
};

await mkdir(OUT, { recursive: true });
for (const [name, svg] of Object.entries(svgs)) await writeFile(`${OUT}/${name}`, svg + "\n");
// The favicon is the app icon.
await writeFile("app/icon.svg", svgs["app-icon.svg"] + "\n");
for (const [name, svg] of Object.entries(pngs)) await sharp(Buffer.from(svg)).png().toFile(`${OUT}/${name}`);
console.log(`wrote ${Object.keys(svgs).length + Object.keys(pngs).length} files to ${OUT}`);
