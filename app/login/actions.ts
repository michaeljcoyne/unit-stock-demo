"use server";

import { redirect } from "next/navigation";
import {
  DEMO_PASSWORD,
  DEMO_USERNAMES,
  isStaffRole,
  safeNextPath,
  usernameToEmail,
} from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type SignInState = {
  /** Which part of the page the error belongs under. */
  source: "credentials" | "demo";
  error: string;
  /** What was typed, so the form can show it again after React resets it. */
  username?: string;
} | null;

const WRONG_CREDENTIALS = "Wrong username or password.";

/**
 * Signs in with a username and password, or as a demo user when the form carries `demo`
 * (one of the role names). Returns an error for the form, or redirects on success.
 */
export async function signIn(_previous: SignInState, formData: FormData): Promise<SignInState> {
  const demo = formData.get("demo");
  const source = demo === null ? "credentials" : "demo";

  let email: string | null;
  let password: string;
  let username: string | undefined;
  if (source === "demo") {
    if (!isStaffRole(demo)) return { source, error: "Choose one of the demo roles." };
    email = usernameToEmail(DEMO_USERNAMES[demo]);
    password = DEMO_PASSWORD;
  } else {
    username = String(formData.get("username") ?? "");
    password = String(formData.get("password") ?? "");
    if (!username.trim() || !password) return { source, username, error: "Enter your username and password." };
    email = usernameToEmail(username);
  }
  if (!email) return { source, username, error: WRONG_CREDENTIALS };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    // 400 is a wrong username or password; anything else means Auth itself is unreachable.
    if (error.status === 400) {
      return {
        source,
        username,
        error: source === "demo" ? "The demo accounts are not set up yet. Try again later." : WRONG_CREDENTIALS,
      };
    }
    return { source, username, error: "Sign-in is unavailable right now. Try again shortly." };
  }

  redirect(safeNextPath(formData.get("next")));
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  // The demo accounts are shared: the default "global" scope would sign out every other visitor on this one.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
