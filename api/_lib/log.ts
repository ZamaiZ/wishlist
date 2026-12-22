import { randomUUID } from 'node:crypto'
import type { VercelRequest, VercelResponse } from '@vercel/node'

export type Logger = { requestId: string; log: (level: 'info' | 'error', data: Record<string, unknown>) => void }

/**
 * Logger estruturado por requisição: uma linha JSON por evento, com o mesmo id que a Vercel mostra (`x-vercel-id`).
 * O id também volta ao cliente no cabeçalho `x-request-id` (e no corpo, a cargo do handler).
 */
export function startRequest(route: string, req: VercelRequest, res: VercelResponse): Logger {
  const requestId = String(req.headers['x-vercel-id'] ?? randomUUID())
  const started = Date.now()
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('x-request-id', requestId)
  return {
    requestId,
    log: (level, data) => console[level](JSON.stringify({ route, requestId, ms: Date.now() - started, ...data })),
  }
}
