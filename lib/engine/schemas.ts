import { Type } from "@google/genai";

// ---------- response schemas (Google: a real schema beats describing JSON in the prose) ----------
export const BLUEPRINT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    trigger: { type: Type.STRING, enum: ["load", "scroll-into-view", "hover", "tap", "other"] },
    anchor: { type: Type.STRING },
    elements: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          count: { type: Type.INTEGER },
          shape: { type: Type.STRING },
          color: { type: Type.STRING },
          approx_size: { type: Type.STRING },
        },
        propertyOrdering: ["name", "count", "shape", "color", "approx_size"],
      },
    },
    spatial: { type: Type.STRING },
    timeline: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: { t: { type: Type.STRING }, event: { type: Type.STRING } },
        propertyOrdering: ["t", "event"],
      },
    },
    motion: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          element: { type: Type.STRING },
          // which LAYER this motion plays at its moment: primary = the lead change the eye follows;
          // secondary = chrome moving BECAUSE of the primary; ambient = the background/world reacting
          // (blur/dim/de-blur — most-skipped); micro = input-bound feedback (press, tick, ripple, spring
          // landing); enter = added to screen; exit = removed from screen.
          layer: { type: Type.STRING, enum: ["primary", "secondary", "ambient", "micro", "enter", "exit"] },
          change: { type: Type.STRING, enum: ["fade", "slide", "scale", "blur", "rotate", "color", "text", "count"] },
          motion_class: { type: Type.STRING, enum: ["transform", "camera", "reveal", "parallax", "morph", "other"] },
          from: { type: Type.STRING },
          to: { type: Type.STRING },
          // when this motion begins, on the clip's clock — without it codegen has to guess the sequence
          start_ms: { type: Type.INTEGER },
          duration_ms: { type: Type.INTEGER },
          easing: { type: Type.STRING },
          // closest cubic-bezier [x1,y1,x2,y2]; an estimate unless the motion was measured
          bezier: { type: Type.ARRAY, items: { type: Type.NUMBER } },
          stagger_ms: { type: Type.INTEGER },
          direction: { type: Type.STRING, enum: ["up", "down", "left", "right", "in", "out", "none"] },
          // short anchor phrase (or beat index) this motion co-occurs with — motions sharing a value
          // happened AT THE SAME TIME, so the UI groups them as one moment.
          concurrent_with: { type: Type.STRING },
          confidence: { type: Type.STRING, enum: ["high", "medium", "low"] },
          // true if this is a triggered micro-interaction (press/tick/ripple/spring-landing/overshoot).
          // Independent of `inferred`: a CONFIRMED press is micro:true, inferred:false.
          micro: { type: Type.BOOLEAN },
          inferred: { type: Type.BOOLEAN },
          // the UI PATTERN / intent this motion serves — what a dev would BUILD, not just the mechanic.
          // e.g. "rotating subtitle carousel", "live metric counter", "infinite log ticker",
          // "staggered grid entrance", "hover lift". Names the COMPONENT, not the property change.
          purpose: { type: Type.STRING },
        },
        propertyOrdering: ["element", "layer", "change", "motion_class", "from", "to", "start_ms", "duration_ms", "easing", "bezier", "stagger_ms", "direction", "concurrent_with", "confidence", "micro", "inferred", "purpose"],
        required: ["element", "change", "from", "to", "start_ms", "duration_ms", "easing", "confidence"],
      },
    },
    feel: { type: Type.ARRAY, items: { type: Type.STRING } },
    story: { type: Type.STRING },
    beats: { type: Type.ARRAY, items: { type: Type.STRING } },
    blind_spots: { type: Type.ARRAY, items: { type: Type.STRING } },
    agent_prompt: { type: Type.STRING },
    confidence: { type: Type.STRING, enum: ["high", "medium", "low"] },
  },
  // agent_prompt LAST so it's generated after every fact it should summarize
  propertyOrdering: ["summary", "story", "beats", "trigger", "anchor", "elements", "spatial", "timeline", "motion", "feel", "blind_spots", "confidence", "agent_prompt"],
  required: ["summary", "elements", "timeline", "motion", "confidence", "agent_prompt"],
};

export const PLAN_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    frames: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          clip_time_s: { type: Type.NUMBER },
          annotations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                bbox: { type: Type.ARRAY, items: { type: Type.INTEGER } },
                arrow: { type: Type.STRING, enum: ["up", "down", "left", "right", "none"] },
                glyph: { type: Type.STRING, enum: ["arrow", "scroll", "drop", "grow", "shrink", "appear", "vanish", "loop", "final", "none"] },
              },
              propertyOrdering: ["label", "bbox", "arrow", "glyph"],
            },
          },
        },
        propertyOrdering: ["clip_time_s", "annotations"],
      },
    },
  },
  required: ["frames"],
};

export const LOCALIZE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    boxes: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          index: { type: Type.INTEGER },
          box_2d: { type: Type.ARRAY, items: { type: Type.INTEGER } },
        },
        required: ["index", "box_2d"],
      },
    },
  },
  required: ["boxes"],
};

export const MECHANIC_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    mechanic: { type: Type.STRING, enum: ["scale", "slide", "camera", "reveal", "none"] },
    direction: { type: Type.STRING, enum: ["up", "down", "left", "right", "in", "out", "none"] },
    from: { type: Type.STRING },
    to: { type: Type.STRING },
    confidence: { type: Type.STRING, enum: ["high", "medium", "low"] },
    reason: { type: Type.STRING },
  },
  required: ["mechanic", "confidence"],
  propertyOrdering: ["mechanic", "direction", "from", "to", "confidence", "reason"],
};
