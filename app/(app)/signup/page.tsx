import { Suspense } from "react";
import { AuthPage } from "@/components/auth-page";

// One unified auth screen handles both sign-in and sign-up (Google OAuth).
export default function SignupPage() {
  return <Suspense>
      <AuthPage />
    </Suspense>;
}
