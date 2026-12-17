export type Motion = {
  element?: string;
  layer?: string;
  change?: string;
  motion_class?: string;
  from?: string;
  to?: string;
  start_ms?: number;
  duration_ms?: number;
  easing?: string;
  bezier?: number[];
  stagger_ms?: number;
  direction?: string;
  concurrent_with?: string;
  confidence?: string;
  micro?: boolean;
  inferred?: boolean;
  purpose?: string;
};

export type Blueprint = {
  summary?: string;
  story?: string;
  beats?: string[];
  trigger?: string;
  anchor?: string;
  elements?: { name?: string; count?: number; shape?: string; color?: string; approx_size?: string }[];
  spatial?: string;
  timeline?: { t?: string; event?: string }[];
  motion?: Motion[];
  feel?: string[];
  blind_spots?: string[];
  agent_prompt?: string;
  confidence?: string;
  /** Read from the live page rather than estimated from pixels. Only on URL analyses. */
  measured?: MeasuredMotion[];
};

/** One animation read out of a running page (see capture.ts). Times are on the clip's clock. */
export type MeasuredMotion = {
  element: string;
  source: "css-animation" | "css-transition" | "web-animation" | "js-style";
  property: string;
  from: string;
  to: string;
  start_ms: number;
  duration_ms: number;
  easing: string;
  iterations: number | "infinite";
  stagger_ms?: number;
  count?: number;
};
