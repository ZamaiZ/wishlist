import { useCallback, useEffect, useRef, useState } from 'react'
import { ImageError, isHttpUrl, isStoredImageUrl, rehostImageUrl, removeStoredImage, reuseStoredImage, uploadImageFile } from '../lib/imageUpload'
import type { ImportMeta } from '../lib/importDraft'
import type { ItemInput, Priority } from '../types'

export const MAX_DRAFTS = 30
export const MAX_IMAGES = 8
const KEY = 'wishlist-drafts'

export type DraftImage = { id: string; url: string | null; preview: string; status: 'uploading' | 'ok' | 'error'; error?: string }
export type ItemDraft = {
  id: string
  title: string
  description: string
  sourceUrl: string
  priceCents: number | null
  categoryId: string | null
  priority: Priority
  images: DraftImage[]
  open: boolean
  /** Só em itens vindos de um arquivo importado. */
  meta?: ImportMeta
}
export type DraftState = 'uploading' | 'ready' | 'draft'

const uid = () => crypto.randomUUID()
export const emptyDraft = (): ItemDraft => ({ id: uid(), title: '', description: '', sourceUrl: '', priceCents: null, categoryId: null, priority: 2, images: [], open: true })

export const hasContent = (d: ItemDraft) => !!(d.meta || d.title.trim() || d.description.trim() || d.sourceUrl.trim() || d.priceCents != null || d.images.length)

/** Só o título é obrigatório; link preenchido precisa ser válido. Lista vazia = pronto. */
export function missingOf(d: ItemDraft): string[] {
  const out: string[] = []
  if (!d.title.trim()) out.push('título')
  if (d.sourceUrl.trim() && !isHttpUrl(d.sourceUrl.trim())) out.push('link válido')
  return out
}
export const stateOf = (d: ItemDraft): DraftState =>
  d.images.some((i) => i.status === 'uploading') ? 'uploading' : missingOf(d).length === 0 ? 'ready' : 'draft'

/** Rascunho -> linha do banco. Imagem com erro fica de fora; categoria que não existe mais vira "Sem categoria". */
export function toRow(d: ItemDraft, categoryIds: Set<string>): ItemInput & { purchased_at?: string } {
  return {
    ...(d.meta?.boughtAt ? { purchased_at: d.meta.boughtAt } : {}),
    title: d.title.trim(),
    description: d.description.trim() || null,
    price_cents: d.priceCents,
    images: d.images.filter((i) => i.status === 'ok' && i.url).map((i) => i.url as string),
    source_url: d.sourceUrl.trim() || null,
    category_id: d.categoryId && categoryIds.has(d.categoryId) ? d.categoryId : null,
    priority: d.priority,
  }
}

/** Publica os prontos. Se o banco recusar (ou a rede cair), nada é marcado como publicado: o rascunho fica. */
export async function publishDrafts(drafts: ItemDraft[], categoryIds: Set<string>, insert: (rows: ItemInput[]) => Promise<string | null>) {
  const ready = drafts.filter((d) => stateOf(d) === 'ready')
  if (ready.length === 0) return { publishedIds: [] as string[], error: null }
  const error = await insert(ready.map((d) => toRow(d, categoryIds)))
  return { publishedIds: error ? [] : ready.map((d) => d.id), error }
}

type Saved = { v: 1; savedAt: number; drafts: ItemDraft[] }

/** No máximo 4 envios ao mesmo tempo: uma importação traz centenas de fotos de uma vez. */
let running = 0
const waiting: (() => void)[] = []
async function queued<T>(job: () => Promise<T>): Promise<T> {
  while (running >= 4) await new Promise<void>((resolve) => waiting.push(resolve))
  running++
  try {
    return await job()
  } finally {
    running--
    waiting.shift()?.()
  }
}

/** Link de fora é baixado pelo servidor; o que já está no app é só reaproveitado. */
const fromUrl = (url: string) => (isStoredImageUrl(url) ? reuseStoredImage(url) : rehostImageUrl(url))

function load(key: string): { drafts: ItemDraft[]; savedAt: number | null } {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as Saved | null
    if (saved?.v === 1 && Array.isArray(saved.drafts) && saved.drafts.length > 0) {
      return { drafts: saved.drafts.map((d) => ({ ...emptyDraft(), ...d, images: (d.images ?? []).filter((i) => i.status === 'ok' && i.url) })), savedAt: saved.savedAt }
    }
  } catch {
    /* rascunho corrompido: começa do zero */
  }
  return { drafts: [emptyDraft()], savedAt: null }
}

/** Lista de rascunhos de itens: autosave no navegador, upload de imagens (arquivo ou link) e limpeza do Storage. */
export function useDraftItems(key = KEY) {
  const initial = useRef(load(key))
  const [drafts, setDrafts] = useState<ItemDraft[]>(initial.current.drafts)
  const [savedAt, setSavedAt] = useState<number | null>(initial.current.savedAt)
  const [restored, setRestored] = useState(initial.current.savedAt != null)
  const draftsRef = useRef(drafts)
  draftsRef.current = drafts

  // autosave com debounce: guarda só imagens já enviadas (URL pública)
  useEffect(() => {
    const t = setTimeout(() => {
      const meaningful = drafts.filter(hasContent)
      if (meaningful.length === 0) {
        localStorage.removeItem(key)
        setSavedAt(null)
        return
      }
      const now = Date.now()
      const clean = meaningful.map((d) => ({ ...d, images: d.images.filter((i) => i.status === 'ok' && i.url) }))
      try {
        localStorage.setItem(key, JSON.stringify({ v: 1, savedAt: now, drafts: clean } satisfies Saved))
        setSavedAt(now)
      } catch {
        /* armazenamento cheio ou bloqueado: segue sem salvar */
      }
    }, 500)
    return () => clearTimeout(t)
  }, [drafts, key])

  // avisa antes de sair com itens ainda não publicados
  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (draftsRef.current.some(hasContent)) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', onUnload)
    return () => window.removeEventListener('beforeunload', onUnload)
  }, [])

  const patch = useCallback((id: string, p: Partial<ItemDraft>) => setDrafts((all) => all.map((d) => (d.id === id ? { ...d, ...p } : d))), [])
  const patchImage = useCallback(
    (id: string, imgId: string, p: Partial<DraftImage>) =>
      setDrafts((all) => all.map((d) => (d.id === id ? { ...d, images: d.images.map((i) => (i.id === imgId ? { ...i, ...p } : i)) } : d))),
    [],
  )

  const addImage = useCallback(
    (id: string, preview: string, job: () => Promise<string>, imgId: string = uid()) => {
      const current = draftsRef.current.find((d) => d.id === id)
      if (!current || current.images.length >= MAX_IMAGES) return
      const image: DraftImage = { id: imgId, url: null, preview, status: 'uploading' }
      const add = (all: ItemDraft[]) => all.map((d) => (d.id === id && d.images.length < MAX_IMAGES ? { ...d, images: [...d.images, image] } : d))
      draftsRef.current = add(draftsRef.current) // a próxima chamada do mesmo lote precisa enxergar esta imagem
      setDrafts(add)
      const exists = () => !!draftsRef.current.find((d) => d.id === id)?.images.some((i) => i.id === imgId)
      // quem foi removido enquanto esperava a vez nem começa a subir
      queued(() => (exists() ? job() : Promise.reject(new ImageError('Envio cancelado.')))).then(
        (url) => {
          if (preview.startsWith('blob:')) URL.revokeObjectURL(preview)
          // o cartão ou a imagem podem ter sido removidos enquanto subia: então apaga o arquivo recém-enviado
          if (!exists()) return void removeStoredImage(url)
          patchImage(id, imgId, { url, preview: url, status: 'ok', error: undefined })
        },
        (e: unknown) => patchImage(id, imgId, { status: 'error', error: e instanceof ImageError ? e.message : 'Não foi possível enviar a imagem.' }),
      )
    },
    [patchImage],
  )

  const addFiles = useCallback(
    (id: string, files: File[]) => files.forEach((f) => addImage(id, URL.createObjectURL(f), () => uploadImageFile(f))),
    [addImage],
  )
  /** Link de imagem: o servidor baixa e hospeda. Devolve false se o texto não for um link http(s). */
  const addUrl = useCallback(
    (id: string, url: string): boolean => {
      const u = url.trim()
      if (!isHttpUrl(u)) return false
      addImage(id, u, () => fromUrl(u))
      return true
    },
    [addImage],
  )

  /** Importação: envia a foto de um item com um id escolhido antes, para saber depois se ela chegou. */
  const attach = useCallback(
    (id: string, imgId: string, source: File | string) =>
      typeof source === 'string'
        ? addImage(id, source, () => fromUrl(source), imgId)
        : addImage(id, URL.createObjectURL(source), () => uploadImageFile(source), imgId),
    [addImage],
  )
  const replaceAll = useCallback((next: ItemDraft[]) => {
    draftsRef.current = next
    setDrafts(next)
  }, [])

  const removeImage = useCallback(
    (id: string, imgId: string) => {
      const img = draftsRef.current.find((d) => d.id === id)?.images.find((i) => i.id === imgId)
      setDrafts((all) => all.map((d) => (d.id === id ? { ...d, images: d.images.filter((i) => i.id !== imgId) } : d)))
      // não apaga do Storage se outro cartão (cópia) ainda usa a mesma imagem
      const shared = draftsRef.current.some((d) => d.images.some((i) => i.url === img?.url && !(d.id === id && i.id === imgId)))
      if (img?.url && !shared) void removeStoredImage(img.url)
    },
    [],
  )
  const makeMain = useCallback(
    (id: string, imgId: string) =>
      setDrafts((all) => all.map((d) => (d.id === id ? { ...d, images: [...d.images.filter((i) => i.id === imgId), ...d.images.filter((i) => i.id !== imgId)] } : d))),
    [],
  )

  const addCard = useCallback(() => setDrafts((all) => (all.length >= MAX_DRAFTS ? all : [...all.map((d) => ({ ...d, open: false })), emptyDraft()])), [])
  const duplicate = useCallback(
    (id: string) =>
      setDrafts((all) => {
        const i = all.findIndex((d) => d.id === id)
        if (i < 0 || all.length >= MAX_DRAFTS) return all
        // a cópia usa as mesmas URLs: ao remover uma imagem de um cartão, as do outro seguem válidas (só apagamos do Storage no descarte total)
        const copy: ItemDraft = { ...all[i], id: uid(), title: all[i].title ? `${all[i].title} (cópia)` : '', images: all[i].images.filter((x) => x.status === 'ok').map((x) => ({ ...x, id: uid() })), open: true }
        return [...all.slice(0, i + 1), copy, ...all.slice(i + 1)]
      }),
    [],
  )
  const removeCard = useCallback((id: string) => {
    const d = draftsRef.current.find((x) => x.id === id)
    setDrafts((all) => {
      const rest = all.filter((x) => x.id !== id)
      return rest.length ? rest : [emptyDraft()]
    })
    // não apaga do Storage se outro cartão (cópia) usa a mesma imagem
    const others = new Set(draftsRef.current.filter((x) => x.id !== id).flatMap((x) => x.images.map((i) => i.url)))
    d?.images.forEach((i) => i.url && !others.has(i.url) && void removeStoredImage(i.url))
  }, [])
  const setAllOpen = useCallback((open: boolean) => setDrafts((all) => all.map((d) => ({ ...d, open }))), [])

  const discardAll = useCallback(() => {
    draftsRef.current.forEach((d) => d.images.forEach((i) => i.url && void removeStoredImage(i.url)))
    localStorage.removeItem(key)
    setSavedAt(null)
    setRestored(false)
    setDrafts([emptyDraft()])
  }, [key])

  /** Depois de publicar: tira os itens publicados da lista, sem apagar as imagens (agora fazem parte dos itens). */
  const removePublished = useCallback((ids: string[]) => {
    setDrafts((all) => {
      const rest = all.filter((d) => !ids.includes(d.id))
      return rest.length ? rest : [emptyDraft()]
    })
  }, [])

  return { drafts, savedAt, restored, dismissRestored: () => setRestored(false), patch, replaceAll, attach, addFiles, addUrl, removeImage, makeMain, addCard, duplicate, removeCard, setAllOpen, discardAll, removePublished }
}
