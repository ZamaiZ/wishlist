import type { VercelRequest, VercelResponse } from '@vercel/node'
import { z } from 'zod'
import { HttpError, requireAdmin } from './_lib/auth.js'
import { rehostImage } from './_lib/images.js'
import { startRequest } from './_lib/log.js'
import { rateLimit } from './_lib/ratelimit.js'

const bodySchema = z.object({ url: z.string().trim().max(2000).url().refine((u) => /^https?:\/\//i.test(u)) })

export type RehostApiDeps = {
  requireAdmin: (authHeader?: string) => Promise<{ email: string }>
  rateLimit: (key: string, limit: number, windowSeconds: number) => Promise<boolean>
  rehost: (url: string) => Promise<string | null>
}

type Result = { status: number; body: { url: string } | { error: string; code: string }; log: Record<string, unknown> }

/** Baixa uma imagem pelo link (só admin), converte para WebP e hospeda no Storage. */
export async function handleRehost(input: unknown, ctx: { authHeader?: string; deps: RehostApiDeps }): Promise<Result> {
  let admin: { email: string }
  try {
    admin = await ctx.deps.requireAdmin(ctx.authHeader)
  } catch (e) {
    if (e instanceof HttpError) {
      const error = e.status === 403 ? 'forbidden' : e.status === 500 ? 'internal' : 'unauthorized'
      return { status: e.status, body: { error, code: e.code }, log: { stage: 'auth', code: e.code, detail: e.detail } }
    }
    return { status: 401, body: { error: 'unauthorized', code: 'invalid_token' }, log: { stage: 'auth', code: 'invalid_token', detail: e instanceof Error ? e.message : String(e) } }
  }
  const parsed = bodySchema.safeParse(input)
  if (!parsed.success) return { status: 400, body: { error: 'invalid_request', code: 'invalid_url' }, log: { stage: 'validate' } }
  if (!(await ctx.deps.rateLimit(`rehost:${admin.email}`, 120, 3600))) {
    return { status: 429, body: { error: 'rate_limited', code: 'rate_limited' }, log: { stage: 'rate_limit', admin: admin.email } }
  }
  const url = await ctx.deps.rehost(parsed.data.url)
  if (!url) {
    return { status: 422, body: { error: 'image_unavailable', code: 'image_unavailable' }, log: { stage: 'rehost', admin: admin.email, host: new URL(parsed.data.url).host } }
  }
  return { status: 200, body: { url }, log: { stage: 'done', admin: admin.email } }
}

const realDeps: RehostApiDeps = { requireAdmin: (h) => requireAdmin(h), rateLimit, rehost: (u) => rehostImage(u) }

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const { requestId, log } = startRequest('/api/rehost-image', req, res)
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    log('info', { status: 405, stage: 'method' })
    return res.status(405).json({ error: 'method_not_allowed', code: 'method_not_allowed', requestId })
  }
  try {
    const r = await handleRehost(req.body, { authHeader: req.headers.authorization, deps: realDeps })
    log(r.status >= 400 ? 'error' : 'info', { status: r.status, ...r.log })
    return res.status(r.status).json({ ...r.body, requestId })
  } catch (e) {
    log('error', { status: 500, stage: 'unhandled', code: 'internal', detail: e instanceof Error ? e.message : String(e) })
    return res.status(500).json({ error: 'internal', code: 'internal', requestId })
  }
}
