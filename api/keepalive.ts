import { timingSafeEqual } from 'node:crypto'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { anonClient } from './_lib/supabase.js'

export type KeepaliveDeps = { ping: () => Promise<void> }

const safeEqual = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

/** Chamado pelo cron da Vercel. Uma leitura simples impede que o plano gratuito do Supabase pause o projeto por inatividade. */
export async function handleKeepalive(authHeader: string | undefined, ctx: { secret: string | undefined; deps: KeepaliveDeps }) {
  if (!ctx.secret || !authHeader || !safeEqual(authHeader, `Bearer ${ctx.secret}`)) return { status: 401, body: { ok: false } }
  try {
    await ctx.deps.ping()
    return { status: 200, body: { ok: true } }
  } catch {
    return { status: 500, body: { ok: false } }
  }
}

const realDeps: KeepaliveDeps = {
  ping: async () => {
    // Uma consulta simples ao banco (não muda nada no banco).
    const { error } = await anonClient().rpc('signup_open')
    if (error) throw error
  },
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store')
  const header = Array.isArray(req.headers.authorization) ? req.headers.authorization[0] : req.headers.authorization
  const r = await handleKeepalive(header, { secret: process.env.CRON_SECRET, deps: realDeps })
  return res.status(r.status).json(r.body)
}
