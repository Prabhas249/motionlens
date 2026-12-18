"use client";

import { createClient } from "@/lib/supabase/client";

/**
 * Make sure there is a session before a run. Visitors who never signed in get a
 * guest account on the spot (Supabase anonymous sign-in), with the same free
 * credits and history as anyone else. Signing in later keeps that work.
 * Returns false only when guest runs are switched off for the project.
 */
export async function ensureSession(): Promise<boolean> {
  const supabase = createClient();
  const { data } = await supabase.auth.getUser();
  if (data.user) return true;
  const { error } = await supabase.auth.signInAnonymously();
  if (error) return false;
  window.dispatchEvent(new Event("credits-updated"));
  return true;
}

export const GUEST_OFF = "Runs without an account are switched off right now. Sign in (top right) to continue.";
