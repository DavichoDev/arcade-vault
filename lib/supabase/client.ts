import { createBrowserClient } from "@supabase/ssr";

/** Supabase client for Client Components. */
export function createClient() {
  // Literal access is required so Next.js can inline the values in the browser bundle.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url)
    throw new Error("Missing environment variable NEXT_PUBLIC_SUPABASE_URL");
  if (!key)
    throw new Error(
      "Missing environment variable NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    );

  return createBrowserClient(url, key);
}
