import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Cloud sync is optional. When these env vars are absent the app runs exactly as
// before — fully local, no login. When present, sign-in + live sharing turn on.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isSyncConfigured = Boolean(url && anonKey)

export const supabase: SupabaseClient | null = isSyncConfigured
  ? createClient(url!, anonKey!, {
      auth: { persistSession: true, autoRefreshToken: true },
    })
  : null

// Shape of a row in the `trips` table (see supabase/schema.sql).
export interface TripRow {
  id: string
  owner: string
  collaborators: string[]
  data: unknown // the full Trip object as JSONB
  updated_at: string
}
