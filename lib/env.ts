import { z } from "zod";

const supabaseEnvSchema = z.object({
  url: z.url({ error: "NEXT_PUBLIC_SUPABASE_URL must be a URL" }),
  anonKey: z
    .string({ error: "NEXT_PUBLIC_SUPABASE_ANON_KEY is required" })
    .min(1, { error: "NEXT_PUBLIC_SUPABASE_ANON_KEY is required" }),
});

export type SupabaseEnv = z.infer<typeof supabaseEnvSchema>;

/** Validates the public Supabase settings. Throws one error listing every problem. */
export function parseSupabaseEnv(input: { url?: string; anonKey?: string }): SupabaseEnv {
  const result = supabaseEnvSchema.safeParse(input);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => issue.message).join("; ");
    throw new Error(`Invalid Supabase environment: ${problems}. See .env.example.`);
  }
  return result.data;
}

/**
 * The public Supabase settings for this deployment. The `process.env.NEXT_PUBLIC_*`
 * references must stay literal so Next.js can inline them into the browser bundle.
 */
export function supabaseEnv(): SupabaseEnv {
  return parseSupabaseEnv({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
}
