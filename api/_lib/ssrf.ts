import { lookup as dnsLookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import { Agent, request as undiciRequest } from 'undici'

export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UnsafeUrlError'
  }
}

export class FetchError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FetchError'
  }
}

export type Lookup = (host: string) => Promise<string[]>
export type RequestImpl = (
  url: URL,
  opts: { address: string; timeoutMs: number; signal: AbortSignal; accept: string },
) => Promise<{
  status: number
  headers: Record<string, string | undefined>
  body: AsyncIterable<Uint8Array>
  dispose?: () => void
}>
export type SsrfDeps = { lookup?: Lookup; request?: RequestImpl }

function parseV4(ip: string): number[] | null {
  const p = ip.split('.')
  if (p.length !== 4) return null
  const n = p.map((x) => (/^\d{1,3}$/.test(x) ? Number(x) : NaN))
  return n.every((x) => x >= 0 && x <= 255) ? n : null
}

function privateV4([a, b, c]: number[]): boolean {
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113) ||
    a >= 224
  )
}

function parseV6(raw: string): number[] | null {
  let ip = raw.split('%')[0]
  const lastColon = ip.lastIndexOf(':')
  const tail = ip.slice(lastColon + 1)
  if (tail.includes('.')) {
    const v4 = parseV4(tail)
    if (!v4) return null
    ip = `${ip.slice(0, lastColon + 1)}${((v4[0] << 8) | v4[1]).toString(16)}:${((v4[2] << 8) | v4[3]).toString(16)}`
  }
  const halves = ip.split('::')
  if (halves.length > 2) return null
  const groups = (s: string) => (s === '' ? [] : s.split(':'))
  const head = groups(halves[0])
  const rest = halves.length === 2 ? groups(halves[1]) : []
  const missing = 8 - head.length - rest.length
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null
  const all = [...head, ...Array(halves.length === 2 ? missing : 0).fill('0'), ...rest]
  const bytes: number[] = []
  for (const g of all) {
    if (!/^[0-9a-f]{1,4}$/i.test(g)) return null
    const v = parseInt(g, 16)
    bytes.push(v >> 8, v & 0xff)
  }
  return bytes
}

/** true para qualquer endereço que não seja unicast público. Entrada inválida também é tratada como privada. */
export function isPrivateIp(ip: string): boolean {
  const kind = isIP(ip)
  if (kind === 4) return privateV4(parseV4(ip)!)
  if (kind !== 6) return true
  const b = parseV6(ip)
  if (!b) return true
  const zeroPrefix = (n: number) => b.slice(0, n).every((x) => x === 0)
  if (zeroPrefix(10) && b[10] === 0xff && b[11] === 0xff) return privateV4(b.slice(12)) // ::ffff:a.b.c.d
  if (zeroPrefix(12)) return true // ::, ::1 e IPv4-compatível
  if (b[0] === 0x00 && b[1] === 0x64 && b[2] === 0xff && b[3] === 0x9b && b.slice(4, 12).every((x) => x === 0))
    return privateV4(b.slice(12)) // NAT64
  if (b[0] === 0x20 && b[1] === 0x02) return privateV4(b.slice(2, 6)) // 6to4
  if ((b[0] & 0xfe) === 0xfc) return true // ULA
  if (b[0] === 0xfe && (b[1] & 0xc0) === 0x80) return true // link-local
  if (b[0] === 0xff) return true // multicast
  if (b[0] === 0x20 && b[1] === 0x01 && b[2] === 0x0d && b[3] === 0xb8) return true // documentação
  return false
}

const defaultLookup: Lookup = async (host) => (await dnsLookup(host, { all: true })).map((r) => r.address)

export async function assertPublicUrl(raw: string, deps: SsrfDeps = {}): Promise<{ url: URL; address: string }> {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new UnsafeUrlError('URL inválida')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new UnsafeUrlError('Protocolo não permitido')
  if (url.username || url.password) throw new UnsafeUrlError('URL com credenciais')
  if (url.port && url.port !== '80' && url.port !== '443') throw new UnsafeUrlError('Porta não permitida')

  const host = url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase()
  if (!host || host === 'localhost' || /\.(localhost|internal|local)$/.test(host)) throw new UnsafeUrlError('Host não permitido')

  if (isIP(host)) {
    if (isPrivateIp(host)) throw new UnsafeUrlError('Endereço privado')
    return { url, address: host }
  }
  const addresses = await (deps.lookup ?? defaultLookup)(host)
  if (addresses.length === 0 || addresses.some(isPrivateIp)) throw new UnsafeUrlError('Endereço privado')
  return { url, address: addresses[0] }
}

const defaultRequest: RequestImpl = async (url, { address, timeoutMs, signal, accept }) => {
  const family = isIP(address)
  const agent = new Agent({
    headersTimeout: timeoutMs,
    bodyTimeout: timeoutMs,
    // Conecta sempre no IP já validado (evita DNS rebinding); SNI/Host continuam do hostname.
    connect: {
      lookup: ((_host: string, opts: { all?: boolean }, cb: (...args: any[]) => void) =>
        opts?.all ? cb(null, [{ address, family }]) : cb(null, address, family)) as never,
    },
  })
  const r = await undiciRequest(url, {
    dispatcher: agent,
    method: 'GET',
    signal,
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; WishlistBot/1.0)', accept, 'accept-language': 'pt-BR,pt;q=0.9' },
  })
  const headers: Record<string, string | undefined> = {}
  for (const [k, v] of Object.entries(r.headers)) headers[k.toLowerCase()] = Array.isArray(v) ? v[0] : v
  return {
    status: r.statusCode,
    headers,
    body: r.body,
    dispose: () => {
      r.body.destroy()
      void agent.close()
    },
  }
}

export type SafeFetchOptions = { maxBytes?: number; timeoutMs?: number; maxRedirects?: number; accept?: string }
const REDIRECTS = new Set([301, 302, 303, 307, 308])

export async function safeFetch(
  raw: string,
  opts: SafeFetchOptions = {},
  deps: SsrfDeps = {},
): Promise<{ finalUrl: string; contentType: string; body: Buffer }> {
  const { maxBytes = 2 * 1024 * 1024, timeoutMs = 8000, maxRedirects = 3, accept = 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5' } = opts
  const request = deps.request ?? defaultRequest
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    let current = raw
    for (let hop = 0; ; hop++) {
      const { url, address } = await assertPublicUrl(current, deps)
      const res = await request(url, { address, timeoutMs, signal: controller.signal, accept })
      try {
        if (REDIRECTS.has(res.status) && res.headers.location) {
          if (hop >= maxRedirects) throw new FetchError('Redirecionamentos demais')
          current = new URL(res.headers.location, url).toString()
          continue
        }
        if (res.status >= 400) throw new FetchError(`HTTP ${res.status}`)
        const chunks: Uint8Array[] = []
        let total = 0
        for await (const chunk of res.body) {
          total += chunk.length
          if (total > maxBytes) throw new FetchError('Resposta grande demais (too large)')
          chunks.push(chunk)
        }
        return { finalUrl: url.toString(), contentType: res.headers['content-type'] ?? '', body: Buffer.concat(chunks) }
      } finally {
        res.dispose?.()
      }
    }
  } finally {
    clearTimeout(timer)
  }
}
