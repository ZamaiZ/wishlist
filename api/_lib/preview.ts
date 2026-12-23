import { safeFetch } from './ssrf.js'

export type Preview = { title: string | null; priceCents: number | null; imageUrl: string | null }

/** Teto do campo de preço do app: R$ 9.999.999,99. */
const MAX_CENTS = 999_999_999

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

const decode = (s: string) =>
  s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (all, code: string) => {
    if (code[0] !== '#') return ENTITIES[code.toLowerCase()] ?? all
    const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1))
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : all
  })

const clean = (v: unknown) => (typeof v === 'string' ? decode(v).replace(/\s+/g, ' ').trim().slice(0, 200) : '') || null

/** "1.299,90" | "1299.90" | 1299.9 -> centavos. */
function toCents(v: unknown): number | null {
  let value = typeof v === 'number' ? v : NaN
  if (typeof v === 'string') {
    const s = v.replace(/[^\d.,]/g, '')
    const cut = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'))
    // 1 ou 2 casas depois do último sinal são centavos; 3 são milhar
    const decimal = cut >= 0 && s.length - cut - 1 <= 2
    value = Number(decimal ? `${s.slice(0, cut).replace(/[.,]/g, '')}.${s.slice(cut + 1)}` : s.replace(/[.,]/g, ''))
  }
  const cents = Math.round(value * 100)
  return cents > 0 && cents <= MAX_CENTS ? cents : null
}

/** Só real: preço em outra moeda entraria errado. */
const inReais = (currency: unknown) => !currency || String(currency).toUpperCase() === 'BRL'

type Node = Record<string, unknown>
const isNode = (v: unknown): v is Node => !!v && typeof v === 'object' && !Array.isArray(v)

/** Procura o primeiro `Product` em qualquer profundidade do JSON-LD. */
function findProduct(v: unknown, depth = 0): Node | null {
  if (depth > 6) return null
  if (isNode(v) && [v['@type']].flat().some((t) => t === 'Product' || t === 'ProductGroup')) return v
  const children = Array.isArray(v) ? v : isNode(v) ? Object.values(v) : []
  for (const child of children) {
    const found = findProduct(child, depth + 1)
    if (found) return found
  }
  return null
}

function jsonLd(html: string): Node | null {
  for (const m of html.matchAll(/<script[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const found = findProduct(JSON.parse(m[1]))
      if (found) return found
    } catch {
      /* bloco inválido: tenta o próximo */
    }
  }
  return null
}

function metaTags(html: string): Map<string, string> {
  const out = new Map<string, string>()
  for (const [tag] of html.matchAll(/<meta\s[^>]*>/gi)) {
    const attrs: Record<string, string> = {}
    for (const a of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) attrs[a[1].toLowerCase()] = a[2] ?? a[3] ?? a[4] ?? ''
    const key = (attrs.property ?? attrs.name ?? attrs.itemprop)?.toLowerCase()
    if (key && attrs.content && !out.has(key)) out.set(key, attrs.content)
  }
  return out
}

function absolute(v: unknown, base: string): string | null {
  const first = Array.isArray(v) ? v[0] : v
  const raw = isNode(first) ? (first.url ?? first.contentUrl) : first
  if (typeof raw !== 'string' || !raw.trim()) return null
  try {
    const url = new URL(decode(raw.trim()), base)
    return /^https?:$/.test(url.protocol) && url.href.length <= 2000 ? url.href : null
  } catch {
    return null
  }
}

/** JSON-LD de produto primeiro, depois Open Graph, por último o `<title>`. `null` quando não há o que aproveitar. */
export function parsePreview(html: string, base: string): Preview | null {
  const product = jsonLd(html)
  const meta = metaTags(html)
  const offer = [product?.offers, (product?.hasVariant as Node[] | undefined)?.[0]?.offers].flat().find(isNode)
  const spec = [offer?.priceSpecification].flat().find(isNode)

  const fromOffer = inReais(offer?.priceCurrency ?? spec?.priceCurrency) ? toCents(offer?.price ?? offer?.lowPrice ?? spec?.price) : null
  const fromMeta = inReais(meta.get('product:price:currency') ?? meta.get('og:price:currency') ?? meta.get('pricecurrency'))
    ? toCents(meta.get('product:price:amount') ?? meta.get('og:price:amount') ?? meta.get('price'))
    : null
  const priceCents = fromOffer ?? fromMeta
  const imageUrl = absolute(product?.image ?? meta.get('og:image') ?? meta.get('twitter:image'), base)
  let title = clean(product?.name) ?? clean(meta.get('og:title')) ?? clean(meta.get('twitter:title'))
  // `<title>` sozinho costuma ser a tela de "você é um robô?": só vale junto de preço ou foto
  if (!title && (imageUrl || priceCents != null)) title = clean(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1])

  return title || priceCents != null || imageUrl ? { title, priceCents, imageUrl } : null
}

function toText(body: Buffer, contentType: string): string {
  const charset = /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(body.subarray(0, 4096).toString('latin1'))?.[1]
  try {
    return new TextDecoder(charset ?? 'utf-8').decode(body)
  } catch {
    return body.toString('utf8')
  }
}

/** Baixa a página da loja (com proteção SSRF) e tira nome, preço e foto. `null` se não der. */
export async function fetchPreview(url: string): Promise<Preview | null> {
  try {
    const { finalUrl, contentType, body } = await safeFetch(url, { maxBytes: 4 * 1024 * 1024 })
    return /html/i.test(contentType) ? parsePreview(toText(body, contentType), finalUrl) : null
  } catch {
    return null
  }
}
