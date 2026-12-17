import { createClient } from '@supabase/supabase-js'

// Publishable (client-safe) settings. Row Level Security in the database decides what each user can access.
// Defaults are this project's public values, so any static host (Netlify, Figma) works without a .env file.
// Set VITE_SUPABASE_URL to an empty string to force local demo mode.
const env = import.meta.env as Record<string, string | undefined>
const url = env.VITE_SUPABASE_URL ?? 'https://cbcepfllkcshvgdexuzr.supabase.co'
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_dYn9SWBbp9rC2uNoOahDSw_vst5NwtA'

/** null when Supabase isn't configured: the app then runs in local demo mode (data stays in this browser). */
export const supabase = url && key ? createClient(url, key) : null
export const cloud = supabase !== null
