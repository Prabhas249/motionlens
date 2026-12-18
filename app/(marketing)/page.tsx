import dynamic from "next/dynamic";
import { Closing, Code, Editor, Examples, Faq, Hero, OpenSource, Pricing, TwoWays } from "@marketing/components/landing/landing";

const Footer = dynamic(() => import("@marketing/components/section/footer").then(m => m.Footer));

// Structured data: lets Google show MotionLens as a software product with
// real prices instead of a bare link.
const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "MotionLens",
  url: "https://motionlens.dev",
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Web",
  description:
    "Measure any UI animation. Paste a live page and MotionLens reads the exact durations, delays and easings from the running code, then hands your AI agent a spec and code. Open source.",
  offers: [
    { "@type": "Offer", name: "Free", price: "0", priceCurrency: "USD" },
    { "@type": "Offer", name: "Pro", price: "9", priceCurrency: "USD" },
    { "@type": "Offer", name: "Studio", price: "19", priceCurrency: "USD" },
  ],
};

export default function Home() {
  return (
    <main className="ml-[calc(50%-50vw)] w-screen bg-white text-[#0B0B0C] [color-scheme:light]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />
      <Hero />
      <TwoWays />
      <Code />
      <Editor />
      <Examples />
      <OpenSource />
      <Pricing />
      <Faq />
      <Closing />
      <div className="mx-auto max-w-[1200px]">
        <Footer />
      </div>
    </main>
  );
}
