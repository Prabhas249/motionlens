import type React from "react";
import { BrandMark } from "@/components/brand-mark";

// The app chip: the frame-trail mark, white on cobalt.
export const LogoIcon = ({ className, ...props }: React.ComponentProps<"span">) => (
	<span
		className={`inline-flex shrink-0 items-center justify-center rounded-[28%] bg-[#2A48F0] text-white ${className ?? ""}`}
		{...props}
	>
		<BrandMark className="w-[72%]" />
	</span>
);

export const Logo = LogoIcon;
