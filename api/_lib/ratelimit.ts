import { serviceClient } from './supabase.js'

/** true = permitido. Em erro do banco, nega (fail closed). */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await serviceClient().rpc('hit_rate_limit', {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  })
  return !error && data === true
}
