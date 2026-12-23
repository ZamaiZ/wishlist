import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** Funções de api/ que o `pnpm dev` serve como a Vercel serve (o Vite não roda a pasta api/). */
const DEV_ROUTES = ['rehost-image', 'link-preview']

/**
 * Só no `pnpm dev`: serve as rotas acima para link de imagem e link de loja funcionarem em localhost.
 * As funções leem SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY do `.env.local` (valores de `supabase status -o env`).
 */
function devApi(): Plugin {
  return {
    name: 'dev-api',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '')
      for (const key of ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY']) {
        if (!process.env[key] && env[key]) process.env[key] = env[key]
      }
      for (const route of DEV_ROUTES) {
        server.middlewares.use(`/api/${route}`, async (req, res) => {
          const chunks: Buffer[] = []
          for await (const chunk of req) chunks.push(chunk as Buffer)
          const raw = Buffer.concat(chunks).toString('utf8')
          let body: unknown = raw
          if ((req.headers['content-type'] ?? '').includes('application/json')) {
            try {
              body = raw ? JSON.parse(raw) : undefined
            } catch {
              body = undefined
            }
          }
          const query = Object.fromEntries(new URL(req.url ?? '', 'http://localhost').searchParams)
          const out = {
            setHeader: (k: string, v: string) => res.setHeader(k, v),
            status(code: number) {
              res.statusCode = code
              return out
            },
            json(payload: unknown) {
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify(payload))
            },
            send: (payload: string) => res.end(payload),
          }
          try {
            const { default: handler } = await server.ssrLoadModule(`/api/${route}.ts`)
            await handler({ method: req.method, query, body, headers: req.headers, socket: req.socket }, out)
          } catch (e) {
            server.config.logger.error(`/api/${route}: ${e instanceof Error ? e.message : String(e)}`)
            out.status(500).json({ ok: false, reason: 'error' })
          }
        })
      }
    },
  }
}

export default defineConfig({
  plugins: [react(), devApi()],
})
