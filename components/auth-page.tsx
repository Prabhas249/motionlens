"use client";

import { GoogleIcon } from "@/components/icons/google-icon";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { FloatingPaths } from "@/components/floating-paths";
import { ThemeToggle } from "@/components/theme-toggle";
import { ChevronLeftIcon } from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useSearchParams } from "next/navigation";

export function AuthPage() {
	// Set by the callback when a guest tried to attach a Google account that already has MotionLens.
	const existing = useSearchParams().get("existing") === "1";

	async function signInWithGoogle() {
		const supabase = createClient();
		const redirectTo = `${window.location.origin}/auth/callback`;
		const { data } = await supabase.auth.getUser();
		// A guest signing in keeps their runs: attach Google to the guest account
		// instead of starting a new one. Falls back to a plain sign-in if linking
		// is off, or if that Google account already has its own MotionLens account.
		if (data.user?.is_anonymous && !existing) {
			const { error } = await supabase.auth.linkIdentity({ provider: "google", options: { redirectTo } });
			if (!error) return;
		}
		if (data.user?.is_anonymous) await supabase.auth.signOut();
		await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
	}

	return (
		<main className="relative md:h-screen md:overflow-hidden lg:grid lg:grid-cols-2">
			<div className="relative hidden h-full flex-col overflow-hidden border-r bg-secondary p-10 lg:flex dark:bg-secondary/20">
				{/* soft cobalt brand wash, top-left → fades out */}
				<div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_0%_0%,color-mix(in_oklab,var(--primary)_14%,transparent)_0%,transparent_55%)]" />
				<div className="absolute inset-0 bg-linear-to-b from-transparent via-transparent to-background" />
				<Logo className="mr-auto size-6" />

				<div className="z-10 mt-auto">
					<blockquote className="space-y-2">
						<p className="text-xl">
							Turn any UI animation into an agent-ready Motion
							Blueprint — drop a clip, your AI agent builds it.
						</p>
						<footer className="font-mono font-semibold text-sm">
							~ MotionLens
						</footer>
					</blockquote>
				</div>
				<div className="absolute inset-0">
					<FloatingPaths position={1} />
					<FloatingPaths position={-1} />
				</div>
			</div>
			<div className="relative flex min-h-screen flex-col justify-center px-8">
				{/* Top Shades */}
				<div
					aria-hidden
					className="absolute inset-0 isolate -z-10 opacity-60 contain-strict"
				>
					<div className="absolute top-0 right-0 h-320 w-140 -translate-y-87.5 rounded-full bg-[radial-gradient(68.54%_68.72%_at_55.02%_31.46%,--theme(--color-foreground/.06)_0,hsla(0,0%,55%,.02)_50%,--theme(--color-foreground/.01)_80%)]" />
					<div className="absolute top-0 right-0 h-320 w-60 rounded-full bg-[radial-gradient(50%_50%_at_50%_50%,--theme(--color-foreground/.04)_0,--theme(--color-foreground/.01)_80%,transparent_100%)] [translate:5%_-50%]" />
					<div className="absolute top-0 right-0 h-320 w-60 -translate-y-87.5 rounded-full bg-[radial-gradient(50%_50%_at_50%_50%,--theme(--color-foreground/.04)_0,--theme(--color-foreground/.01)_80%,transparent_100%)]" />
				</div>
				<Button className="absolute top-7 left-5" variant="ghost" render={<Link href="/" />} nativeButton={false}><ChevronLeftIcon data-icon="inline-start" />Home</Button>
				<ThemeToggle className="absolute top-7 right-5" />

				<div className="mx-auto space-y-5 sm:w-sm">
					<Logo className="size-6 lg:hidden" />
					<div className="flex flex-col space-y-1">
						<h1 className="text-2xl font-medium tracking-[-0.025em]">
							{existing ? "You already have an account" : "Sign in to MotionLens"}
						</h1>
						<p className="text-base text-muted-foreground">
							{existing
								? "That Google account already has MotionLens. Continue to open it. Runs from this guest session stay behind."
								: "Optional. You can measure without an account. Signing in keeps your history and API keys."}
						</p>
					</div>
					<div className="space-y-2">
						<Button className="w-full" onClick={signInWithGoogle}>
							<GoogleIcon data-icon="inline-start" />
							Continue with Google
						</Button>
					</div>
					<p className="mt-8 text-muted-foreground text-sm">
						By clicking continue, you agree to our{" "}
						<a
							className="underline underline-offset-4 hover:text-primary"
							href="/terms"
						>
							Terms of Service
						</a>{" "}
						and{" "}
						<a
							className="underline underline-offset-4 hover:text-primary"
							href="/privacy"
						>
							Privacy Policy
						</a>
						.
					</p>
				</div>
			</div>
		</main>
	);
}
