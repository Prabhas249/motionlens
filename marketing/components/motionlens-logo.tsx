import { BrandMark } from "@/components/brand-mark";

/**
 * MotionLens mark for marketing surfaces. Uses currentColor. `animated` plays
 * the frames in turn; most places pass `animated={false}`.
 */
export function MotionLensLogo({ className, animated = true, tile = false }: { className?: string; animated?: boolean; tile?: boolean }) {
  return <BrandMark className={className} playing={animated} tile={tile} />;
}
