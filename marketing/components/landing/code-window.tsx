"use client";

import * as React from "react";
import { LINEAR_SAMPLE } from "@marketing/lib/linear-sample";

// linear.app's headline, as measured: 8 lines, 1000ms each, 30ms apart, from 50ms.
const h = LINEAR_SAMPLE.rows[0];
const b = h.bezier.join(", ");
const gap = h.stagger!.gap;

const FILES = {
  "Framer Motion": {
    file: "Headline.tsx",
    code: `const line = {
  hidden: { opacity: 0, y: "20%" },
  show: (i: number) => ({
    opacity: 1, y: 0,
    transition: {
      duration: ${h.duration / 1000},
      delay: ${h.start / 1000} + i * ${gap / 1000},
      ease: [${b}],
    },
  }),
};

<motion.span custom={i} variants={line}
  initial="hidden" animate="show" />`,
  },
  CSS: {
    file: "headline.css",
    code: `.title-line {
  animation: rise ${h.duration}ms cubic-bezier(${b}) both;
  animation-delay: calc(${h.start}ms + var(--i) * ${gap}ms);
}

@keyframes rise {
  from { opacity: 0; transform: translateY(20%); }
}

@media (prefers-reduced-motion: reduce) {
  .title-line { animation-name: fade; }
  @keyframes fade { from { opacity: 0; } }
}`,
  },
  GSAP: {
    file: "headline.ts",
    code: `gsap.from(".title-line", {
  opacity: 0,
  yPercent: 20,
  duration: ${h.duration / 1000},
  delay: ${h.start / 1000},
  stagger: ${gap / 1000},
  ease: CustomEase.create("linear-head",
    "${h.bezier.join(",")}"),
});`,
  },
  Tailwind: {
    file: "tailwind.css",
    code: `@theme {
  --ease-linear-head: cubic-bezier(${b});
  --animate-rise: rise ${h.duration}ms var(--ease-linear-head) both;
}

<span class="animate-rise motion-reduce:animate-none
  [animation-delay:calc(${h.start}ms+var(--i)*${gap}ms)]">`,
  },
  "React Native": {
    file: "Headline.native.tsx",
    code: `const style = useAnimatedStyle(() => ({
  opacity: p.value,
  transform: [{ translateY: (1 - p.value) * 12 }],
}));

p.value = withDelay(${h.start} + i * ${gap},
  withTiming(1, {
    duration: ${h.duration},
    easing: Easing.bezier(${b}),
  }));`,
  },
} as const;

type Tab = keyof typeof FILES;

export function CodeWindow() {
  const [tab, setTab] = React.useState<Tab>("Framer Motion");
  const f = FILES[tab];
  return (
    <div className="overflow-hidden rounded-[14px] bg-[#0d0e11] text-[#e8e8e6] shadow-[0_0_0_1px_rgb(255_255_255/0.06),0_30px_80px_-30px_rgb(10_20_80/0.7)]">
      <div role="tablist" aria-label="Export as" className="flex gap-1 overflow-hidden border-b border-white/[0.07] px-2 pt-2">
        {(Object.keys(FILES) as Tab[]).map((k) => (
          <button
            key={k}
            role="tab"
            type="button"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`shrink-0 rounded-t-[8px] px-3 py-2 text-[12.5px] transition-colors duration-150 ${
              tab === k ? "bg-white/[0.07] text-white" : "text-white/45 hover:text-white/80"
            }`}
          >
            {k}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between px-4 pt-3 font-mono text-[11.5px] text-white/40">
        <span>{f.file}</span>
        <span>from {LINEAR_SAMPLE.site}, measured</span>
      </div>
      <pre className="h-[300px] overflow-hidden px-4 py-3 font-mono text-[12.5px] leading-[1.7] max-sm:text-[11px]">{f.code}</pre>
    </div>
  );
}
