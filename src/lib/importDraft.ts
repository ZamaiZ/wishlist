import { emptyDraft, MAX_IMAGES, type ItemDraft } from '../hooks/useDraftItems'
import type { Category, Item, Priority } from '../types'
import { isHttpUrl } from './imageUpload'
import { parseImportPrice } from './importPrice'
import { plain } from './wishlist'
import type { FieldKey, ParsedItem } from './wishlistMarkdown'

export type ProblemField = 'title' | 'description' | 'price' | 'category' | 'link' | 'photos'
export type Problem = { field: ProblemField; line: number; message: string }
/** Foto citada no arquivo; `imageId` aponta para a imagem do rascunho quando o envio começou. */
export type PhotoRef = { ref: string; imageId: string | null; line: number }

export type ImportMeta = {
  line: number
  lines: Partial<Record<FieldKey, number>>
  include: boolean
  skip?: 'exists' | 'duplicate' | 'example'
  boughtAt: string | null
  /** Erros que só somem quando o campo é escolhido de novo. */
  price?: string
  category?: string
  photos: PhotoRef[]
  warnings: { field?: ProblemField; line: number; message: string }[]
}

export type ImportStatus = 'skipped' | 'error' | 'uploading' | 'warning' | 'ready'

export const FIELD_LABEL: Record<ProblemField, string> = { title: 'Nome', description: 'Descrição', price: 'Preço', category: 'Categoria', link: 'Link', photos: 'Foto' }

const PHOTO_FILE = /\.(jpe?g|png|webp)$/i
const fileKey = (ref: string) => ref.split(/[\\/]/).pop()!.trim().toLowerCase()
const titleKey = (title: string) => plain(title.trim().replace(/\s+/g, ' '))
const PRIORITY: Record<string, Priority> = { baixa: 1, media: 2, alta: 3, '1': 1, '2': 2, '3': 3 }

/** A foto citada que ainda não virou imagem (não anexada, envio falhou ou foi perdido ao recarregar). */
export function pendingPhotos(d: ItemDraft): PhotoRef[] {
  return (d.meta?.photos ?? []).filter((p) => {
    const image = d.images.find((i) => i.id === p.imageId)
    return !image || image.status === 'error'
  })
}

function photoMessage(d: ItemDraft, p: PhotoRef): string {
  const image = d.images.find((i) => i.id === p.imageId)
  if (image?.error) return `“${p.ref}”: ${image.error}`
  if (isHttpUrl(p.ref)) return `O link “${p.ref}” não foi baixado.`
  if (!PHOTO_FILE.test(p.ref)) return `“${p.ref}” não é um formato aceito. Use JPG, PNG ou WebP.`
  return `A foto “${fileKey(p.ref)}” não foi anexada.`
}

/** O que impede salvar. Vazio significa que o item pode entrar. */
export function problemsOf(d: ItemDraft): Problem[] {
  const meta = d.meta
  if (!meta) return []
  const out: Problem[] = []
  const add = (field: ProblemField, message: string, line?: number) =>
    out.push({ field, message, line: line ?? meta.lines[field as FieldKey] ?? meta.line })

  if (!d.title.trim()) add('title', 'Falta o nome do item.')
  else if (d.title.length > 200) add('title', 'Passa de 200 caracteres.')
  if (meta.price) add('price', meta.price)
  if (meta.category) add('category', meta.category)
  const link = d.sourceUrl.trim()
  if (link && (!isHttpUrl(link) || link.length > 2000)) add('link', 'Use um link completo, começando com https://')
  if (d.description.length > 2000) add('description', 'Passa de 2000 caracteres.')
  pendingPhotos(d).forEach((p) => add('photos', photoMessage(d, p), p.line))
  return out
}

export function statusOf(d: ItemDraft): ImportStatus {
  if (!d.meta?.include) return 'skipped'
  if (problemsOf(d).length) return 'error'
  if (d.images.some((i) => i.status === 'uploading')) return 'uploading'
  return d.meta.warnings.length ? 'warning' : 'ready'
}

/** Ao escolher preço ou categoria, o erro (e o aviso) daquele campo deixa de valer. */
export function withResolved(d: ItemDraft, patch: Partial<ItemDraft>): Partial<ItemDraft> {
  if (!d.meta || (!('priceCents' in patch) && !('categoryId' in patch))) return patch
  let meta = d.meta
  if ('priceCents' in patch) meta = { ...meta, price: undefined, warnings: meta.warnings.filter((w) => w.field !== 'price') }
  if ('categoryId' in patch) meta = { ...meta, category: undefined }
  return { ...patch, meta }
}

/** "22/12/2026" ou "2026-12-22" -> ISO ao meio-dia local. */
function boughtDate(raw: string): string | null {
  const br = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw)
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw)
  if (!br && !iso) return null
  const [y, m, day] = br ? [+br[3], +br[2], +br[1]] : [+iso![1], +iso![2], +iso![3]]
  const date = new Date(y, m - 1, day, 12)
  return date.getMonth() === m - 1 && date.getDate() === day ? date.toISOString() : null
}

/** Arquivo lido -> rascunhos validados. Nada existente é alterado e nenhuma categoria é criada. */
export function buildImport(parsed: ParsedItem[], categories: Category[], existing: Item[], files: File[]): ItemDraft[] {
  const taken = new Set(existing.map((i) => titleKey(i.title)))
  const seen = new Set<string>()
  const names = new Set(files.map((f) => f.name.toLowerCase()))

  const drafts = parsed.map((p): ItemDraft => {
    const warnings: ImportMeta['warnings'] = p.notes.map((n) => ({ ...n }))
    const warn = (field: FieldKey | ProblemField, message: string, target?: ProblemField) =>
      warnings.push({ field: target, line: p.lines[field as FieldKey] ?? p.line, message })

    const price = parseImportPrice(p.price)
    if (price.warning) warn('price', price.warning, 'price')

    const wanted = p.category.trim()
    const category =
      categories.find((c) => c.name.trim().toLowerCase() === wanted.toLowerCase()) ?? categories.find((c) => plain(c.name.trim()) === plain(wanted))
    const unknown = wanted && !category && plain(wanted) !== 'sem categoria'

    const priority = p.priority ? PRIORITY[plain(p.priority.trim())] : 2
    if (!priority) warn('priority', `Prioridade “${p.priority}” não existe (Baixa, Média ou Alta). Ficou Média.`)

    const boughtAt = p.boughtAt ? boughtDate(p.boughtAt) : null
    if (p.boughtAt && !boughtAt) warn('boughtAt', `Data de compra “${p.boughtAt}” não reconhecida. Use dd/mm/aaaa.`)

    if (p.photos.length > MAX_IMAGES) warn('photos', `Só as ${MAX_IMAGES} primeiras fotos entram.`, 'photos')

    const title = p.title.replace(/\s+/g, ' ').trim()
    const key = titleKey(title)
    const skip = /\(exemplo\)\s*$/i.test(title) ? 'example' : key && taken.has(key) ? 'exists' : key && seen.has(key) ? 'duplicate' : undefined
    if (key) seen.add(key)

    return {
      ...emptyDraft(),
      open: false,
      title,
      description: p.description.trim(),
      sourceUrl: p.link.trim(),
      priceCents: price.cents,
      categoryId: category?.id ?? null,
      priority: priority ?? 2,
      meta: {
        line: p.line,
        lines: p.lines,
        include: !skip,
        skip,
        boughtAt,
        price: price.error,
        category: unknown ? `A categoria “${wanted}” não existe. Escolha uma ou “Sem categoria”.` : undefined,
        photos: p.photos.slice(0, MAX_IMAGES).map((ref) => ({ ref, imageId: null, line: p.lines.photos ?? p.line })),
        warnings,
      },
    }
  })

  // o que precisa de atenção vem primeiro; a ordem não muda enquanto a pessoa corrige
  const rank = (d: ItemDraft) => {
    if (!d.meta!.include) return 3
    const missing = d.meta!.photos.some((p) => !isHttpUrl(p.ref) && !names.has(fileKey(p.ref)))
    if (missing || problemsOf({ ...d, meta: { ...d.meta!, photos: [] } }).length) return 0
    return d.meta!.warnings.length ? 1 : 2
  }
  return drafts.sort((a, b) => rank(a) - rank(b))
}

export type PhotoJob = { draftId: string; imageId: string; source: File | string }

/** Para cada foto pendente que tem de onde vir (link ou arquivo com o mesmo nome), prepara o envio. */
export function planPhotos(drafts: ItemDraft[], files: File[]): { drafts: ItemDraft[]; jobs: PhotoJob[] } {
  const byName = new Map(files.map((f) => [f.name.toLowerCase(), f]))
  const jobs: PhotoJob[] = []
  const next = drafts.map((d) => {
    if (!d.meta) return d
    const pending = new Set(pendingPhotos(d))
    const stale = new Set<string>()
    const photos = d.meta.photos.map((p) => {
      if (!pending.has(p)) return p
      const source = isHttpUrl(p.ref) ? p.ref : byName.get(fileKey(p.ref))
      if (!source) return p
      if (p.imageId) stale.add(p.imageId)
      const imageId = crypto.randomUUID()
      jobs.push({ draftId: d.id, imageId, source })
      return { ...p, imageId }
    })
    return { ...d, images: d.images.filter((i) => !stale.has(i.id)), meta: { ...d.meta, photos } }
  })
  return { drafts: next, jobs }
}

/** Arquivos anexados que nenhum item cita. */
export function unusedFiles(drafts: ItemDraft[], files: File[]): string[] {
  const cited = new Set(drafts.flatMap((d) => d.meta?.photos.map((p) => fileKey(p.ref)) ?? []))
  return files.map((f) => f.name).filter((n) => !cited.has(n.toLowerCase()))
}
