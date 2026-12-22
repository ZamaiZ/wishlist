import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { env } from './env.js'

const opts = { auth: { persistSession: false, autoRefreshToken: false } }
let service: SupabaseClient | null = null

/** Cliente com chave de serviço: só existe no servidor. */
export function serviceClient(): SupabaseClient {
  return (service ??= createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), opts))
}

export function anonClient(): SupabaseClient {
  return createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), opts)
}
