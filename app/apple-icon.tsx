import { ImageResponse } from "next/og";
import { BRAND, STROKE, markParts } from "@/lib/brand";

const P = markParts();

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// PNG of the mark for iOS, which ignores SVG icons. Geometry from lib/brand.
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: BRAND.blue }}>
        <svg width="134" height="134" viewBox="0 0 64 64">
          <path d={P.trail} fill="none" stroke="#fff" strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round" />
          <path d={P.ball} fill="#fff" />
        </svg>
      </div>
    ),
    size,
  );
}
