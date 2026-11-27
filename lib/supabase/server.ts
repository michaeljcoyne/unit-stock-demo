import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseEnv } from "@/lib/env";

/**
 * Supabase client for server components, server actions and route handlers, acting as the
 * signed-in user via their session cookies. Never uses the service-role key: RLS is the
 * authorisation layer. Create one per request; do not share it between requests.
 */
export async function createClient() {
  // Cookies first: during a build's prerender this is where a page turns out to be dynamic and
  // stops, so a build without the Supabase settings (as in CI) never reaches the env check.
  const cookieStore = await cookies();
  const { url, anonKey } = supabaseEnv();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server components cannot set cookies. The session refresh in proxy.ts
          // writes the refreshed cookies instead.
        }
      },
    },
  });
}
