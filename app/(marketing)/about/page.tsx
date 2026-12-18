import type { Metadata } from "next";
import Link from "next/link";
import { PageShell, Section } from "@marketing/components/page-shell";

export const metadata: Metadata = {
  title: "About",
  description: "Why MotionLens exists: AI agents read code well but cannot see motion. MotionLens measures it for them.",
  alternates: { canonical: "/about" },
};

export default function Page() {
  return (
    <PageShell
      title="Agents can read code."
      tone="They can't see motion."
      intro="MotionLens measures how interfaces move, so the agent building yours works from real numbers instead of a guess."
      frame={8}
    >
      <Section title="The problem">
        <p>
          Ask a coding agent to &ldquo;make it feel like Linear&rdquo; and it will write an animation. It will
          not be Linear&apos;s. A video model samples about one frame a second, and most interface motion is
          over in under one. The agent never saw the stagger, the easing, or the delay. It saw a before and an
          after, and filled in the middle.
        </p>
      </Section>

      <Section title="What MotionLens does">
        <p>
          <strong>From a live page, it measures.</strong> It opens the page in a real browser and reads every
          animation while it plays: the start, the duration, the easing curve, the stagger, from and to. These
          numbers come from the running code, so they are exact.
        </p>
        <p>
          <strong>From a recording, it estimates, and says so.</strong> For apps and prototypes you can&apos;t
          link to, a model watches the film frame by frame. Every timing it writes is marked as an estimate,
          with how sure it is and what it could not see.
        </p>
        <p>
          Then it writes the motion as code for Framer Motion, CSS, GSAP, Tailwind or React Native, or hands the
          numbers straight to your agent over MCP.
        </p>
      </Section>

      <Section title="Why the horse">
        <p>
          In 1878 Eadweard Muybridge set up twelve cameras along a track in Palo Alto to settle one question:
          does a galloping horse ever have all four feet off the ground? Painters had always drawn the legs
          stretched out front and back. The photographs showed they were wrong. The feet do leave the ground,
          but tucked under the body.
        </p>
        <p>
          Nobody could see it until somebody measured it. That plate is on every page of this site because it
          is the job we do for interfaces.
        </p>
      </Section>

      <Section title="Open, and yours to run">
        <p>
          MotionLens is MIT-licensed. The recorder, the engine and the MCP server live in{" "}
          <a href="https://github.com/Prabhas249/motionlens" target="_blank" rel="noopener noreferrer">
            one public repository
          </a>
          . You can run the MCP server on your own machine with your own model key, or host the whole thing
          yourself. The hosted version is here for when you&apos;d rather not.
        </p>
      </Section>

      <Section title="Who makes it">
        <p>
          MotionLens is built by{" "}
          <a href="https://x.com/Prabhas_24_" target="_blank" rel="noopener noreferrer">
            @Prabhas_24_
          </a>{" "}
          and{" "}
          <a href="https://x.com/rithiksai03" target="_blank" rel="noopener noreferrer">
            @rithiksai03
          </a>
          . Every change is a public pull request; the <Link href="/changelog">changelog</Link> lists them.
          Questions, bugs or ideas: <a href="mailto:support@motionlens.dev">support@motionlens.dev</a>.
        </p>
      </Section>
    </PageShell>
  );
}
