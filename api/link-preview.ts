import type { VercelRequest, VercelResponse } from '@vercel/node'
import { z } from 'zod'
import { HttpError, requireAdmin } from './_lib/auth.js'
import { startRequest } from './_lib/log.js'
import { fetchPreview, type Preview } from './_lib/preview.js'
import { rateLimit } from './_lib/ratelimit.js'

const bodySchema = z.object({ url: z.string().trim().max(2000).url().refine((u) => /^https?:\/\//i.test(u)) })

export type PreviewApiDeps = {
  requireAdmin: (authHeader?: string) => Promise<{ email: string }>
  rateLimit: (key: string, limit: number, windowSeconds: number) => Promise<boolean>
  preview: (url: string) => Promise<Preview | null>
}

type Result = { status: number; body: Preview | { error: string; code: string }; log: Record<string, unknown> }

/** Lê nome, preço e foto da página de uma loja (só admin). Não grava nada. */
export async function handlePreview(input: unknown, ctx: { authHeader?: string; deps: PreviewApiDeps }): Promise<Result> {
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
  if (!(await ctx.deps.rateLimit(`preview:${admin.email}`, 200, 3600))) {
    return { status: 429, body: { error: 'rate_limited', code: 'rate_limited' }, log: { stage: 'rate_limit', admin: admin.email } }
  }
  const found = await ctx.deps.preview(parsed.data.url)
  if (!found) {
    return { status: 422, body: { error: 'page_unavailable', code: 'page_unavailable' }, log: { stage: 'preview', admin: admin.email, host: new URL(parsed.data.url).host } }
  }
  return { status: 200, body: found, log: { stage: 'done', admin: admin.email } }
}

const realDeps: PreviewApiDeps = { requireAdmin: (h) => requireAdmin(h), rateLimit, preview: fetchPreview }

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const { requestId, log } = startRequest('/api/link-preview', req, res)
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    log('info', { status: 405, stage: 'method' })
    return res.status(405).json({ error: 'method_not_allowed', code: 'method_not_allowed', requestId })
  }
  try {
    const r = await handlePreview(req.body, { authHeader: req.headers.authorization, deps: realDeps })
    log(r.status >= 400 ? 'error' : 'info', { status: r.status, ...r.log })
    return res.status(r.status).json({ ...r.body, requestId })
  } catch (e) {
    log('error', { status: 500, stage: 'unhandled', code: 'internal', detail: e instanceof Error ? e.message : String(e) })
    return res.status(500).json({ error: 'internal', code: 'internal', requestId })
  }
}
