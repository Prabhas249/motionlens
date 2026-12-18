"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { cn } from "@marketing/lib/utils";

/** One field: paste a page, go straight into a run in the app. No account needed. */
export function UrlForm({ tone = "light", className }: { tone?: "light" | "blue"; className?: string }) {
  const router = useRouter();
  const [url, setUrl] = React.useState("");
  const [warn, setWarn] = React.useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = url.trim();
    if (!/^(https?:\/\/)?[^\s/]+\.[^\s]{2,}/i.test(v)) {
      setWarn(true);
      return;
    }
    router.push(`/dashboard?url=${encodeURIComponent(v)}`);
  };

  const blue = tone === "blue";
  return (
    <form onSubmit={submit} className={cn("w-full max-w-[560px]", className)}>
      <div
        className={cn(
          "flex h-14 items-center gap-2 rounded-full p-1.5 pl-5 transition-shadow duration-150 ease-out",
          blue
            ? "bg-white shadow-[0_10px_40px_-12px_rgb(0_0_0/0.35)]"
            : "bg-white shadow-[0_0_0_1px_rgb(0_0_0/0.1),0_6px_24px_-10px_rgb(0_0_0/0.18)] focus-within:shadow-[0_0_0_2px_#2A48F0,0_6px_24px_-10px_rgb(0_0_0/0.18)]",
        )}
      >
        <label htmlFor={`url-${tone}`} className="sr-only">
          Page address
        </label>
        <input
          id={`url-${tone}`}
          type="text"
          inputMode="url"
          autoComplete="url"
          spellCheck={false}
          placeholder="linear.app"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setWarn(false);
          }}
          className="min-w-0 flex-1 bg-transparent text-[16px] text-[#0B0B0C] outline-none placeholder:text-[#9aa0a6]"
        />
        <button
          type="submit"
          className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-[#0B0B0C] px-5 text-[15px] font-medium text-white transition-transform duration-150 ease-out active:scale-[0.96]"
        >
          Measure
          <ArrowRight className="size-4" aria-hidden />
        </button>
      </div>
      <p aria-live="polite" className={cn("mt-3 pl-5 text-[13px]", blue ? "text-white/80" : "text-[#5d646a]")}>
        {warn ? "Type a page address, like linear.app" : "Free · no account · MIT open source"}
      </p>
    </form>
  );
}
