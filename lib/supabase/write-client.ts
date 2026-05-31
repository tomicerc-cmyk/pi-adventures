import type { SupabaseClient } from "@supabase/supabase-js"
import { createAdminClient } from "@/lib/supabase/admin"
import { createServerClient } from "@/lib/supabase/server"

/** Prefer service role for server writes (bypasses restrictive RLS). Falls back to anon. */
export function createWriteClient(): SupabaseClient {
  const admin = createAdminClient()
  if (admin) return admin

  console.error(
    "[Supabase] SUPABASE_SERVICE_ROLE_KEY is missing; using anon key for writes (may fail if RLS blocks UPDATE)."
  )
  return createServerClient()
}
