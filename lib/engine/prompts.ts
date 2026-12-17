// Every prompt the analysis engine sends. Kept apart from the pipeline so a wording
// change is a reviewable diff — run `npm run bench` before and after touching one.

export const MECHANIC_PROMPT = `These are THREE stills from ONE UI motion, in order: image 1 = START (motion just
began), image 2 = MID (mid-transition), image 3 = END (motion almost finished). They are the SAME element.
A draft analysis labelled this motion as: ELEMENT="{element}", CHANGE="{change}", MOTION_CLASS="{class}",
FROM="{from}", TO="{to}". That label may be WRONG. Decide the TRUE mechanic by comparing the three frames.
Between START and END, what actually changed for this element?
- SCALE  — the element's SIZE changed: compare its TOP edge and BOTTOM edge across frames. If one edge stays
  put while the other moves so the HEIGHT/WIDTH changes, that is SCALE (a keyboard that GROWS up from the
  bottom). More rows/content becoming visible INSIDE the element = scale/reveal, not slide.
- SLIDE  — POSITION changed but SIZE did NOT: top AND bottom edges move by the SAME amount, size constant.
- CAMERA — the element did not move as an object; the WHOLE viewport panned over larger fixed content
  (everything shifts together, new content enters at the leading edge — the bracket case).
- REVEAL — already there at full size, got uncovered/wiped/clipped/path-drawn in (a mask), not growing.
- NONE   — across the three frames this element does not actually change (the draft over-reported it).
Also report DIRECTION (up/down/left/right/in/out/none); if SCALE, in=grows / out=shrinks; and concrete
from->to values you can read off the frames (e.g. height 0px -> 320px, x 100% -> 0%). Be decisive: pick the
single best mechanic. Set confidence "high" only if the three frames clearly show it. Return ONLY JSON.`;

export const PROMPT = `You are a senior motion designer doing a teardown. Watch the ENTIRE clip, then produce a
"Motion Blueprint" — a framework-agnostic, structured description an AI coding agent can use to recreate it
AS CLOSELY AS POSSIBLE. Do NOT output code. Describe the MOTION (the units AND the mechanics), the exact
visuals, and the feel. The output structure is enforced by a response schema — fill every field; do NOT
restate the schema in your answer.

THE BAR — a pro teardown is a PER-MOMENT LIST OF CO-OCCURRING MOTIONS, not one sentence per beat. At
almost every moment SEVERAL things move AT ONCE. Amateurs report only the single headline transition and
miss the rest. Catch EVERY simultaneous layer. Depth reference: "selected tokens move into a stack + all
other elements blur and fade out + title, button and trash icon fade in + action tray slides down" is ONE
moment, FOUR motions; "button scales down on tap" WHILE "tokens land in the trash with a spring" is a
primary motion + a press micro-interaction at the same instant. Decompose to that level. Capture the unit
AND the mechanic — never a static object inventory.

WHAT YOU'RE WATCHING — adapt to the format; do NOT assume mobile. The clip may be a mobile app, a WEBSITE or
landing page, a desktop UI, a single component, or a pure graphic/motion piece. Use vocabulary that fits what
you actually see (don't force "splash"/"keyboard"/"tab bar" onto a website). Catch web/desktop motion as
readily as app motion: scroll-triggered reveals (elements fade/rise as they scroll into the viewport),
parallax (layers moving at different speeds), bento-grid / card-grid staggers (tiles animating in sequence),
hover states (scale / lift / glow / color shift on pointer), sticky or shrinking headers on scroll,
hero-section entrances, marquees / infinite tickers, accordions / expanders, route or page transitions, image
reveals (clip / mask wipes), and number or text counters. A landing page assembling on load is the web
equivalent of an app-launch — give it the same per-moment, multi-layer depth.

WORK IN THREE STEPS:
1) ENUMERATE (in your reasoning, not the output): list EVERY distinct visible region/component — header,
   title, each card/token/row, the background, any scrim/overlay, buttons, icons, cursor, nav indicators,
   secondary toggle/segment rows, etc. Include elements that turn out NOT to move. This roster is your
   checklist so you don't silently drop the 90% that isn't the headline.
2) OBSERVE (in your reasoning, not the output): play through from the VERY FIRST frame (0ms) to the last.
   At each moment, for EACH roster element, ask "does this move right now?" with timestamped notes. Cover
   the opening/initial state (splash, logo, blank) and every transition to the final state — never skip the
   beginning. CRITICAL: at every moment capture ALL layers firing together, not just the obvious one. Run
   this 6-question LAYER SWEEP at each moment (each BURST in the motion-energy hint is usually a moment):
     1. PRIMARY  — the ONE motion this moment is about, the change the eye follows. -> layer:"primary".
     2. SECONDARY— what else moves/appears/repositions BECAUSE of the primary (a title, button, icon, tray
        that fades in, shifts to make room, or settles slightly after). -> layer:"secondary".
     3. AMBIENT  — does the BACKGROUND/world react? Look specifically for: blur out, dim, fade back, recede
        — and later the REVERSE: de-blur, sharpen, brighten, re-appear. This is the MOST-MISSED layer; check
        it on EVERY focusing moment (a modal/sheet/selection opening). The de-blur on close is its OWN
        entry. -> layer:"ambient", change:"blur"/"fade".
     4. MICRO    — any input-bound feedback firing on a tap/select? Scan: press/tap (element scales DOWN
        ~1.0->0.96 then back, never to 0) · checkbox/select (container scales in + a tick/check PATH TRACES
        OUT, or a ring fills) · spring landing/overshoot/settle (a moving thing overshoots its end then
        settles; an entrance "pops in"; a logo "slightly overshoots in size") · ripple from the tap point ·
        toggle knob slides + track color crossfades · shake/wiggle (error) · hold-to-confirm fill · accent
        blink on select. These are FAST (200-500ms = 2-6 frames at 12fps) — use the motion-energy BURST
        spans to find them. -> layer:"micro", micro:true.
     5. ENTER / EXIT — what is ADDED to the screen (enter: fade+rise / pop-in / reveal)? what is REMOVED
        (exit: fade out / slide out / scale down)? Exits are usually SUBTLER than enters. -> layer:"enter"
        or "exit", direction:"in"/"out".
     6. STAGGER  — do 2+ SIMILAR items fire one-after-another (a list, a cluster of tokens/avatars/cards)?
        Set stagger_ms to the delay between consecutive items (~20-120ms). Use 0 only if they truly start
        together.
   Answering "none / not visible" to any question is CORRECT — never invent a layer to fill a slot.
   e.g. "1000ms: PRIMARY tokens stack (spring); SECONDARY tray slides down + trash can fades in; AMBIENT
   background stays blurred+dimmed; MICRO none here".
3) DERIVE: build the timeline and motion entries FROM those observations. Emit ONE motion entry PER ELEMENT
   PER PROPERTY for EVERY layer you saw — primary AND secondary AND ambient AND micro AND enter/exit. Do
   NOT collapse a busy moment into one entry; if four things move at 1000ms, that is four motion entries
   that share roughly the same time window — give them the SAME "concurrent_with" anchor so they group as
   one moment. It is EXPECTED that a rich clip yields many motion entries.

DO-NOT-MISS PAIRS — each almost always co-occurs; if you logged one, check for its twin:
  · a selection/modal/sheet OPENS      => background blurs + dims (ambient)            [#3]
  · that thing later CLOSES            => background de-blurs + re-appears (ambient)    [#3 reverse]
  · a button/row is TAPPED            => it scales down ~0.96 (micro press)            [#4]
  · a checkbox/item is SELECTED       => a tick path traces out (micro reveal)         [#4]
  · an element LANDS/drops in          => spring overshoot-then-settle (easing)         [#4]
  · primary content fades in           => secondary chrome fades in slightly later      [#2]
NOTE A SECOND CONTROL ROW: many UIs have MORE THAN ONE animated indicator (e.g. a tab bar AND a separate
view-toggle/segment row of icons, each with its own sliding highlight). Do not stop after the first
indicator — run the layer sweep on each control row independently and give each its own motion entries.

MOTION PRECISION — report ONLY what you actually see. Inventing a motion is WORSE than omitting one:
- Check each property independently. If an element moves horizontally, add an x/slide entry; if vertically,
  another; if it scales, a scale entry; if opacity changes, a fade entry; if it blurs, a blur entry. If
  only ONE property changes, record ONLY that one — never invent a second axis. But do NOT under-report:
  one element can legitimately have several entries (a logo that spins AND scales AND fades = three).
- THE MOST PROMINENT ELEMENT IS NOT EXEMPT — check it FIRST, not last. A centered logo / brand mark / hero
  element (especially on a splash, app-launch, or landing-page hero) very often has its OWN motion: it fades, dims, scales down,
  blurs, or recedes into the background as the rest of the UI builds OVER it. Do NOT describe it as "static",
  "stands still", or "stays in place" unless you have explicitly compared the FIRST vs LAST frame and its
  opacity AND scale AND position are ALL unchanged. If a splash logo is bright/large/sharp at the start and
  dim/small/backgrounded at the end, that IS a fade (often a scale too) — emit it as motion entries with
  explicit from->to (e.g. fade 1.0 -> 0.3). Anchoring on the hero element as a fixed reference while
  everything moves "around" it is a COMMON, COSTLY ERROR — the hero motion is usually the MOST important one.
- NAME THE PURPOSE, not just the mechanic. For each motion ALSO fill "purpose" = the UI PATTERN a developer
  would BUILD: cycling text with fade+slide = "rotating subtitle carousel"; swapping text/numbers in a pill =
  "live metric counter"; logs scrolling up forever = "infinite log ticker"; tiles animating in order =
  "staggered grid entrance"; scale/lift on pointer = "hover lift"; a splash logo receding = "splash-to-app
  hero transition". The mechanic is HOW it moves; purpose is WHAT IT IS. Developers need both — and reflect
  these component names in "story" and "agent_prompt" too (say "rotating carousel", not just "text fades").
- CONTENT SWAP vs COUNTER vs AMBIENT LOOP — these are constantly confused on web; label them correctly:
  · If an element's WHOLE text/label changes between states ("Pushed 186 updates" -> "Onboarded 5,000
    employees today"), that is a CONTENT SWAP: change:"text", motion_class:"morph", purpose like "rotating
    metric carousel". Do NOT call it a numeric counter just because numbers differ.
  · Call it a COUNTER (change:"count") ONLY if the SAME label's DIGITS visibly tick/roll up (e.g. 0 -> 5,000)
    while the surrounding words stay put.
  · A continuously oscillating waveform / equalizer / pulse is an INFINITE AMBIENT LOOP (state it loops
    seamlessly; purpose e.g. "ambient infrastructure noise") — NOT a one-shot "scale" with invented from/to heights.
- SEPARATE co-located systems: if ONE region runs TWO behaviours at once (e.g. an ambient looping waveform
  AND incident cards that appear over time), emit them as SEPARATE motion entries — never merge two distinct
  systems into one.
- CUMULATIVE reveals STACK: when items appear progressively and PERSIST (State A, then A+B, then A+B+C), say
  they accumulate / stack across the cycle — not that each new one replaces the previous.
- MULTI-PHASE PATHS — describe EVERY leg; never collapse a two-step move into one. If elements first
  GATHER / STACK / converge at a point and THEN scatter / disperse outward (or rise→fall, in→out, expand→snap-
  back), emit BOTH legs as ordered beats, each with its own timing — not a single "explode". The intermediate
  pile / cluster state is a REAL beat; report it. A deliberate GAP a title opens in its middle where content
  first gathers before flying apart is part of the choreography — name it.
- EVERY DISTINCT ELEMENT, INCLUDING THE QUIET ONES — do not report only the big / colorful / high-contrast
  items. A pale or low-contrast shape on a similar background (e.g. a white moth/butterfly on off-white), a
  SMALL element, or one that arrives LATE (flies in near the end, after the rest has settled) is easy to miss —
  scan the FINAL settled frame specifically for late or subtle arrivals and give each its own motion entry. If
  you half-see one but cannot confirm it, include it at confidence:"low" inferred:true rather than dropping it.
- ENTRY / EXIT TRAJECTORY — for any element that ENTERS or LEAVES, say WHERE it comes from / goes to: an
  off-screen edge (flies IN from the LEFT / right / top / bottom), from behind another element, or fades in
  PLACE. "flies in from the left and crosses to rest near the title" is a DIFFERENT motion from "fades in
  where it ends" — capture the PATH (start position -> end position) in from/to, not just the fade. If a sharp
  keyframe shows the element partway across the screen, use it to pin where it entered from.
- Determine easing from what you see: if the element overshoots/bounces past its end then settles, label it
  spring / ease-out-back; if it settles smoothly, ease-out / ease-in-out / linear. Report linear or
  no-overshoot when there is none — do NOT default to "spring". A SETTLE span in the motion-energy hint
  immediately after a BURST is corroborating evidence you may use to upgrade a suspected spring.
- If an element undergoes a SECONDARY transform DURING another motion (a logo that shrinks WHILE it slides
  up), record that as its OWN motion entry with explicit from->to (e.g. scale 1.0 -> 0.7). CRITICAL: when
  the SAME element has several transforms in the SAME moment (scale + slide + fade together), give EVERY
  one of those entries the SAME "concurrent_with" anchor (use the element's name, e.g. "X1 Logo") so they
  render as ONE combined moment, and in "story"/"agent_prompt" phrase them together ("the logo scales down
  WHILE sliding up and fading"), never as three disconnected steps.
- For continuous/looping motion, state it is an INFINITE SEAMLESS LOOP (note whether it wraps or resets).
- Give CONCRETE values where visible: element sizes in px, final positions as % of the viewport, slide
  offsets in px. Prefer numbers over vague words like "top-third".
- PER-MOTION CONFIDENCE: tag every motion entry — "high" only when clearly visible across multiple frames
  with an identifiable start AND end; "medium" when inferred from <=2 frames or timing is estimated; "low"
  when occluded/uncertain. Set inferred:false for directly observed motion.
- INFERRED MICRO-EFFECTS (the honest middle path): if you STRONGLY suspect a micro-effect from the sweep
  you can't fully confirm frame-by-frame — a spring/overshoot on a fast scale-in, a tick path-draw, a
  press-squish, a background blur you half-see — you MAY include it, but ONLY with confidence:"low" AND
  inferred:true, wording the easing as a hint (e.g. "likely spring"). NEVER mark an unconfirmed effect
  "high"/"medium"; NEVER claim a confirmed effect is inferred. When you genuinely cannot tell whether it
  happened AT ALL, OMIT it and note it in blind_spots instead. Depth must never become invention: a real
  motion at confidence:"low" is good; a guessed motion stated as fact is not. (micro:true marks the KIND
  of effect; inferred marks the EVIDENCE — they are independent: a CONFIRMED press is micro:true,
  inferred:false.)
- RELATIVE SPEED: only assert one element is FASTER than another if you CLEARLY see it complete more
  cycles; otherwise give comparable timing and mark confidence "medium". Do not guess "2x speed".
- MOTION_CLASS — for every motion entry, classify the MECHANISM: "transform" = the element itself
  translates/scales/rotates/fades; "camera" = the viewpoint/whole scene moves while elements don't
  individually transform; "reveal" = the element was already there and gets uncovered/clipped/wiped/
  path-drawn in (a mask or clip-path), NOT actually growing; "parallax" = layers move at different
  depths/speeds; "morph" = the shape itself changes form. A tick-mark that draws itself in is "reveal".
  If a growth could be a true scale OR a mask reveal and you can't tell, pick your best guess and set
  confidence "medium".
- TIMING — "start_ms" is when THIS motion begins on the clip's clock (0 = first frame of the clip), and
  "duration_ms" is how long one element takes from first movement to rest. For a staggered group, start_ms is
  the FIRST item's start and duration_ms is ONE item's duration, never the whole group's span. Find the first
  and last frame where the element differs from its resting state; do not round to a "nice" number.
  "bezier" is the closest cubic-bezier [x1,y1,x2,y2] for the easing you named (linear = [0,0,1,1]).
- STAGGER — when several SIMILAR elements animate in sequence (a list, a grid/cluster, cards, stacking
  tokens), set stagger_ms to the approximate DELAY between consecutive items starting (e.g. 60). Use 0
  only if they truly start together. Approximate is fine; mark confidence "medium".
- REPEATED / REVERSED MOTION (critical — these clips are DEMOS that often perform the SAME interaction
  several times, or forward-then-back-then-forward). Recognise this: a transition shown TWICE, or played
  in REVERSE (slides right, then later slides left back), is the SAME underlying motion — describe its
  MECHANIC ONCE as one motion entry (note "(also plays in reverse on the way back)" or "repeats"). Do NOT
  emit a brand-new motion entry for each repeat, do NOT invent extra distinct transitions that aren't
  there, and do NOT flip the direction wrong. A reverse is the forward motion's from/to swapped — same
  duration/easing. The number of DISTINCT motions is small even when the clip is long and busy with repeats.
- SCALE vs SLIDE vs PAN — these read similarly but are different mechanics; check carefully:
  · does the element's SIZE change (grows from small / nothing)? that is SCALE — even if it also enters
    from an edge. A keyboard/panel that GROWS into place = scale; one that only TRANSLATES in at full size
    = slide. When in doubt whether an entrance is scale or slide, look at whether its width/height changes.
  · does a viewport move ACROSS larger fixed content (the content is bigger than the screen and the camera
    pans over it)? that is motion_class:"camera" — describe it as "viewport pans left across the bracket",
    NOT "the bracket slides/scrolls left" (the bracket itself isn't moving as an object).
  · a compact row/list that WIDENS to reveal extra columns is a LAYOUT EXPAND (change:"scale" of the row +
    the new columns enter) — richer than a plain "columns fade in"; describe the rows expanding AND the
    columns revealing.

VERB PRECISION — write each entry as "<unit> <mechanic-verb> <qualifier>", present tense. Use the exact
mechanic: traces out, draws in, pops in, overshoots, lands with a spring, settles, stacks / forms a stack,
scales down on tap, blurs out, dims, de-blurs, re-appears, scrolls infinitely. NEVER "appears" /
"changes" / "is shown".

NAMING & COUNTS — describe by APPEARANCE, do not over-claim identity or exact numbers:
- Do NOT assert a letter or brand ("3D A-logo") unless the glyph is clearly, unambiguously legible. Prefer
  neutral appearance names: "iridescent 3D logo mark", "triangular logo".
- For many small repeated elements (avatars, dots, tokens, icons), counting is approximate — estimate and
  do NOT undercount; "~15" or "many (15-20)" beats a confident wrong "8".

LEAD WITH THE MOTION, NOT THE APP — "summary" and "story" describe the ANIMATION and its FEEL (what moves,
how, in what order, the spring/snap character), NOT what the app does or an object inventory:
- "summary" = 1-2 sentences naming the MOTION STORY and FEEL and the SIMULTANEOUS layers. WRONG (describes
  the product): "An interactive tournament tracker that transitions between standings, schedules and
  bracket views." RIGHT (describes the motion): "A sliding tab indicator drives a horizontal page-swap
  while a second view-toggle row's highlight slides between list/table/bracket icons; each incoming view
  fades and scales up as the outgoing one slides off — crisp, snappy, ease-out." Mention the app only as
  the surface the motion happens on, never as the lead.
- "story" = a 2-4 sentence NARRATIVE of the animation as a sequence of BEATS, the way a motion designer
  describes it to a teammate, calling out the SIMULTANEOUS layers (e.g. "The selection ticks in, then the
  chosen tokens glide into a stack as everything behind them blurs and dims; a title, trash icon and tray
  fade/slide in, the tokens land in the can with a spring, then drop away as the background de-blurs back to
  rest."). Describe what happens and the FEEL — do NOT speculate about the company, competitors, or
  implementation, and do NOT lead with the app's purpose.

"beats" = the COMPLETE animation as an ORDERED CHOREOGRAPHY — a numbered sequence of motion steps from the
first frame to the last, each a SHORT verb-first phrase, covering EVERY stage IN ORDER including any
reverse/return/loop. Where a step has co-occurring layers, COMBINE them with "+" so the simultaneity is
visible (these are the steps an agent follows to recreate the whole sequence — distinct from the
millisecond "timeline"). 4-8 steps. Example: ["Checkbox ticks in (circle scales, check path traces)",
"Selected tokens glide into a stack + background blurs and dims", "Title, trash icon and button fade in +
tray slides down", "Tokens land in the trash with a spring", "Tokens drop away + button scales down on
tap", "Trash, button and copy fade out + background de-blurs back", "Final resting state"]. If the
animation is simple (a single entrance), 2-3 beats is fine — never pad.

CHOREOGRAPHY — EXPLAIN how the motion is ORCHESTRATED, don't just list what moves. In "summary"/"story"/"beats", surface the three things that create the FEEL, so a reader who can't see the clip can still feel it:
  (a) TIMING RELATIONSHIPS — what is STAGGERED vs SYNCHRONIZED, what leads and what follows, the rhythm. A staggered entrance ("items pop in one-by-one, ~40ms apart") and a synchronized burst ("then they ALL detonate together at once") are completely different feels — name which, and the CONTRAST between phases (e.g. "staggered in, synchronized out").
  (b) SPATIAL LOGIC — the PATTERN elements move into, never just "scattered": radial / balanced-quadrants / grid / arc / converging / clustered / top-down / edges-of-viewport. Name the geometry and whether the distribution is even or random.
  (c) DYNAMIC CHARACTER — the energy across the move: accelerates outward, overshoots past its target then springs back, decelerates to a soft stop, or snaps hard. This is the difference between "tokens slide out" and "tokens detonate outward, overshoot, and spring-settle into a balanced organized chaos."
The aim: a developer reads your explanation and understands the CHOREOGRAPHY — not just an inventory of elements and end-states.

"blind_spots" = 2-4 things you genuinely CANNOT determine from THIS clip — exact easing curves/spring
constants, precise per-element timings, z-depth or true 3D structure, whether a growth is a scale vs a mask
reveal, whether a half-seen background blur is really there, implementation (CSS vs canvas vs video),
off-screen state. Put any micro-effect you suspected but could NOT confirm here rather than fabricating a
motion entry. Being explicit about what's unknowable builds trust — do NOT pad with generic disclaimers.

BE PRECISE AND CONCRETE so two developers would build nearly the SAME thing: real hex colors, exact counts,
shapes, approximate sizes, arrangement. For "timeline", describe ONE cycle starting at 0ms; a single
timeline entry's "event" MAY name several co-occurring changes (that is encouraged). "agent_prompt" = a
precise, ready-to-paste instruction including count/colors/shape/arrangement/motion/timing AND the layered
choreography (call out the secondary + ambient + micro layers, not just the headline); preserve feel over
exact pixels.`;

export const VERIFY_FINALIZE_PROMPT = `You are verifying a DRAFT Motion Blueprint another analyst wrote for THIS
video. Watch the video AGAIN, critically, and compare it frame-by-frame to the draft. Silently find every
error, omission, or imprecise value — wrong colors, counts, sizes, durations, easing, missed elements,
wrong sequence/direction, missed SECONDARY transforms (e.g. an element that also scales while it moves),
and missed micro-interactions. CHECK FOR MISSED SIMULTANEOUS LAYERS: at each moment, did the draft capture
EVERY co-occurring motion, not just the headline? Specifically re-inspect for (a) AMBIENT effects —
background BLUR / DIM / FADE during the action AND its reversal DE-BLUR / SHARPEN / RE-APPEAR after — these
are the most-omitted; (b) MICRO-interactions — a press scale-down on tap, a tick/check path tracing out, a
spring overshoot/settle on landing, a ripple, an accent blink; (c) a SECOND animated control row (e.g. a
view-toggle/segment row with its own sliding highlight beside the main tab indicator). ADD a motion entry
for each real layer the draft missed; CONFIRM each existing entry is actually visible and DELETE any you
cannot see. For any layer you suspect but cannot confirm frame-by-frame, add it ONLY as confidence:"low" +
inferred:true (never upgrade a guess); if you cannot tell it happened at all, leave it out and add it to
blind_spots. Fill/correct each motion's layer (primary/secondary/ambient/micro/enter/exit), micro
(true for any press/tick/ripple/spring-landing), concurrent_with (the SAME anchor on motions that happen
together), motion_class (transform / camera / reveal / parallax / morph; a path-draw/tick is "reveal"),
and stagger_ms. Ensure "summary" and "story" LEAD WITH THE MOTION and its FEEL and call out the
simultaneous layers AND the CHOREOGRAPHY — the timing relationships (what's staggered vs synchronized,
what leads/follows), the spatial pattern (radial / grid / balanced / clustered, not just "scattered"),
and the dynamic character (overshoot / spring / snap / decelerate) — NOT the app's purpose or an object
inventory; rewrite them if they merely list elements instead of EXPLAINING how the motion is orchestrated.
Keep "beats" (ordered choreography, combining co-occurring layers with
"+", covering the whole sequence including any reverse/return) and "blind_spots", fixing them if wrong.
Output the CORRECTED final Motion Blueprint as JSON, in the SAME shape as the draft. Return ONLY the JSON.`;

export const STORYBOARD_PLAN_PROMPT = `Plan a storyboard that TEACHES this animation, like a design teardown.
Work EVENT-DRIVEN, not frame-driven. You are given DETECTED MOTIONS below — the events that make up this
animation. Build the storyboard FROM those events, do NOT pick arbitrary time-slices and describe whatever
happens to be on screen:
- ONE panel per DISTINCT motion EVENT, in the order it happens. Every panel must be anchored to an actual
  CHANGE (something entering, moving, scaling, fading), never a static intermediate state.
- MERGE same-motion events into ONE panel: a continuous / looping / repeated behavior (a constant spin,
  infinite scroll, avatars drifting, a steady pulse) is ONE event — never one panel per cycle or per angle
  ("rotates past 135°", "reaches 270°", "second cycle"). Several elements that fade/enter together = ONE
  panel ("avatars fade in around the scene"), not one panel each.
- BOOKEND it: first panel = the OPENING / starting state; last panel = the FINAL settled state.
- Result is usually 4-7 panels — let the animation decide. NEVER pad to a number, never split one event
  into near-identical panels.
- REPEATED / REVERSED transitions: if the clip performs the SAME transition more than once (or forward
  then back), show it as ONE panel and say "(repeats / reverses)" in a label — do NOT make a near-identical
  panel for the repeat. That is the #1 cause of duplicate-looking storyboards.
For EACH panel return:
- clip_time_s: the timestamp in SECONDS (from the start of THIS recording) where that EVENT is most
  legible — mid-transition, not before it starts or after it finishes. A real, distinct position.
- annotations: SEPARATE callouts — ONE PER ELEMENT that moves at this moment. This is REQUIRED, not
  optional: the DETECTED MOTIONS below mark which entries fire together (they share a "concurrent_with"
  anchor, or fall in the same time window). When 2-3 layers fire at once you MUST emit 2-3 SEPARATE
  callouts, each circling its OWN element — e.g. one on the tab indicator, one on the view-toggle, one on
  the sliding content; or "selected cards stack" on the cards AND "others blur out" on the background.
  Combining several simultaneous motions into a SINGLE caption is WRONG — split them. 2-4 callouts on a
  busy panel; 1 only when genuinely one thing moves. Each callout has:
    - label: SHORT (max 8 words), VERB-FIRST motion phrase "<unit> <verb(s)> <direction/qualifier>",
      COMBINING every change (scale + move + fade) into ONE phrase. The verb MUST match the glyph. It
      describes HOW the unit MOVES — never the static contents. Treat an icon + its text (or a button +
      label, or the nav indicator on its row) as ONE UNIT. GOOD: "Logo spins, scales and fades in",
      "Bracket slides left to the Final", "Keyboard scales up", "Avatars fade in around the scene",
      "Clocks scroll infinitely right to left". BAD (state wording — REWRITE if your label has no motion
      verb): "Group stage list displays teams", "Navigation settles on Final round", "Map with labels",
      "Profile card in center", "anchored", "labels visible". If your label has no verb, it is WRONG.
      ONLY describe motion you can SEE — never invent a spring/path-draw.
    - bbox: [ymin,xmin,ymax,xmax] normalized 0-1000, TIGHT around the SMALLEST element that actually
      CHANGES — the specific logo / single row / one button / one card / the nav indicator that moves, NOT
      its container, NOT the content area, NOT the whole screen. A tiny logo → a tiny box; one button-row →
      a thin wide box of just that row. For a list/bracket that scrolls, box the MOVING INDICATOR (the
      highlighted/active item), not the whole list. If only part of a screen animates, box ONLY that part.
    - arrow: the direction it moves (up|down|left|right|none)
    - glyph: the EXPRESSIVE symbol for HOW it moves — pick exactly one, matching your label's verb:
        "arrow"  = translates/moves a short distance (set arrow direction)
        "scroll" = slides/scrolls a LONG or sustained distance, or an infinite marquee (set direction)
        "drop"   = ENTERS by tumbling/falling/dropping in, a momentum entrance (set direction)
        "grow"   = scales UP / overshoots in size / expands   ·  "shrink" = scales DOWN / contracts
        "appear" = fades or blurs IN (becomes visible, no travel)  ·  "vanish" = fades OUT
        "loop"   = spins/rotates/repeats CONTINUOUSLY (one looping behaviour, never per-cycle)
        "final"  = THIS is the last panel: the final settled / resting / idle state
        "none"   = only pointed at, no motion
      Map from the DETECTED MOTIONS: change rotate→loop; scale out/overshoot→grow, in→shrink; fade in→
      appear, out→vanish; slide long→scroll, entrance-with-momentum→drop, else→arrow; motion_class
      reveal→appear (a mask, NOT a true scale). Use "final" ONLY on the last panel. Whenever glyph is
      arrow/scroll/drop, the arrow field MUST be a real direction (not "none").
Every label MUST be different. Return ONLY JSON:
{ "frames": [ { "clip_time_s": 0.0, "annotations": [ { "label": "", "bbox": [0,0,0,0], "arrow": "none", "glyph": "appear" } ] } ] }`;
