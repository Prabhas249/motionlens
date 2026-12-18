import type React from "react";
import { BrandMark } from "@/components/brand-mark";

// The app chip: the curve mark, white on Lens blue.
export const LogoIcon = ({ className, ...props }: React.ComponentProps<"svg">) => (
	<BrandMark tile className={`shrink-0 ${className ?? ""}`} {...props} />
);

export const Logo = LogoIcon;
