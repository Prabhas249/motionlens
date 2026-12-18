import { BrandMark } from "@/components/brand-mark";

/**
 * MotionLens mark for marketing surfaces. Uses currentColor. `animated` plays
 * the frames in turn; most places pass `animated={false}`.
 */
export function MotionLensLogo({ className, animated = true }: { className?: string; animated?: boolean }) {
  return <BrandMark className={className} playing={animated} />;
}
