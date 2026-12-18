import { ImageResponse } from "next/og";
import { BRAND, MARK_BOX, framePaths } from "@/lib/brand";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// PNG of the mark for iOS, which ignores SVG icons. Geometry from lib/brand.
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: BRAND.blue }}>
        <svg width="124" height={(124 * MARK_BOX.h) / MARK_BOX.w} viewBox={`0 0 ${MARK_BOX.w} ${MARK_BOX.h}`}>
          <path fill="#fff" d={framePaths().join("")} />
        </svg>
      </div>
    ),
    size,
  );
}
