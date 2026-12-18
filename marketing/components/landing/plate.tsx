/*
 * The place the hero stands in: Eadweard Muybridge's "The Horse in Motion"
 * (1878, public domain), the first time motion was measured from film. Printed
 * in our blue. A lens passes over the gallop frame by frame, the way MotionLens
 * reads a page; the times are the plate's own, about 1/25 s per frame.
 */

// Each frame on the plate as [left, top, width, height], fractions of the image.
const CELLS: [number, number, number, number][] = [
  [0.008, 0.0165, 0.2388, 0.3086], [0.2552, 0.0165, 0.2392, 0.3086], [0.502, 0.0165, 0.2403, 0.3086], [0.7495, 0.0165, 0.2417, 0.3086],
  [0.008, 0.3404, 0.2388, 0.313], [0.2552, 0.3404, 0.2392, 0.313], [0.502, 0.3404, 0.2403, 0.313], [0.7495, 0.3404, 0.2417, 0.313],
  [0.008, 0.6673, 0.2388, 0.313], [0.2552, 0.6673, 0.2392, 0.313], [0.502, 0.6673, 0.2403, 0.313],
];
const STEP = 0.34; // seconds the lens spends on each frame
const LOOP = 7.2;

export function Plate({ className = "" }: { className?: string }) {
  return (
    <div className={`relative aspect-[5510/2732] w-full ${className}`}>
      <style>{`
        @keyframes ml-scan { 0% { opacity: 0 } 1.5% { opacity: 1 } ${((STEP * 1.6) / LOOP) * 100}% { opacity: 1 } ${((STEP * 2.4) / LOOP) * 100}% { opacity: 0 } 100% { opacity: 0 } }
        .ml-cell { opacity: 0; animation: ml-scan ${LOOP}s linear infinite both }
        @media (prefers-reduced-motion: reduce) { .ml-cell { animation: none } }
      `}</style>
      <picture>
        <source media="(max-width: 700px)" srcSet="/landing/plate-small.webp" />
        <img
          src="/landing/plate-wide.webp"
          alt="Eadweard Muybridge's The Horse in Motion, 1878: eleven photographs of a galloping horse, printed in blue."
          className="absolute inset-0 size-full select-none"
          draggable={false}
          fetchPriority="high"
        />
      </picture>
      <div aria-hidden className="absolute inset-0">
        {CELLS.map(([l, t, w, h], i) => (
          <div
            key={i}
            className="ml-cell absolute rounded-[3px] shadow-[0_0_0_1.5px_rgb(255_255_255/0.95),0_0_0_6px_rgb(255_255_255/0.18)]"
            style={{ left: `${l * 100}%`, top: `${t * 100}%`, width: `${w * 100}%`, height: `${h * 100}%`, animationDelay: `${i * STEP}s` }}
          >
            <span className="absolute top-2 left-2 rounded-full bg-white px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#1d33b8] max-sm:top-1 max-sm:left-1 max-sm:px-1.5 max-sm:text-[9px]">
              {(i / 25).toFixed(2)}s
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
