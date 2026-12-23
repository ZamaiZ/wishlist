import { supabase } from './supabase'

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const MAX_IMAGE_SIDE = 1600
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }
const BUCKET = 'item-images'

export class ImageError extends Error {}

export const isHttpUrl = (s: string) => /^https?:\/\//i.test(s) && URL.canParse(s)

/** Reduz para no máximo 1600 px no maior lado e converte para WebP. Se algo falhar (ou não compensar), devolve o original. */
async function optimize(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height))
    const w = Math.max(1, Math.round(bitmap.width * scale))
    const h = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.drawImage(bitmap, 0, 0, w, h)
    bitmap.close()
    const encode = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.84))
    let blob = await encode('image/webp')
    if (blob?.type !== 'image/webp') {
      // navegador que não gera WebP: JPEG, com fundo branco no lugar da transparência
      ctx.globalCompositeOperation = 'destination-over'
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, w, h)
      blob = await encode('image/jpeg')
    }
    return blob && blob.size < file.size ? blob : file
  } catch {
    return file
  }
}

/** Valida, otimiza e envia um arquivo ao Storage. Devolve a URL pública. */
export async function uploadImageFile(file: File): Promise<string> {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) throw new ImageError('Use imagens JPG, PNG ou WebP.')
  if (file.size > 25 * 1024 * 1024) throw new ImageError('A imagem é grande demais (máximo 25 MB).')
  const blob = await optimize(file)
  if (blob.size > MAX_IMAGE_BYTES) throw new ImageError('Depois de otimizada, a imagem ainda passa de 5 MB. Use uma menor.')
  const type = blob.type || file.type
  const path = `items/${crypto.randomUUID()}.${EXT[type] ?? 'webp'}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: type, upsert: false })
  if (error) throw new ImageError('Não foi possível enviar a imagem. Tente de novo.')
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

const REHOST_MESSAGES: Record<string, string> = {
  image_unavailable: 'Não foi possível baixar essa imagem (o site pode bloqueá-la). Salve no computador e arraste para cá.',
  invalid_url: 'Esse link não parece ser de uma imagem.',
  rate_limited: 'Muitos downloads por hora. Tente mais tarde ou envie o arquivo.',
  forbidden: 'Este e-mail não tem permissão no servidor.',
  unauthorized: 'Sessão expirada. Entre de novo.',
}

/** Pede ao servidor para baixar a imagem do link e hospedá-la. A mensagem de erro leva código e id da requisição. */
export async function rehostImageUrl(url: string): Promise<string> {
  const { data } = await supabase.auth.getSession()
  let res: Response
  try {
    res = await fetch('/api/rehost-image', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session?.access_token ?? ''}` },
      body: JSON.stringify({ url }),
    })
  } catch {
    throw new ImageError('Sem conexão com o servidor.')
  }
  const body = (await res.json().catch(() => null)) as { url?: string; code?: string; error?: string; requestId?: string } | null
  if (res.ok && body?.url) return body.url
  const ref = [`HTTP ${res.status}`, body?.code, body?.requestId ?? res.headers.get('x-request-id')].filter(Boolean).join(' · ')
  throw new ImageError(`${REHOST_MESSAGES[body?.code ?? ''] ?? 'Não foi possível baixar a imagem.'} [${ref}]`)
}

/** A URL já é de uma foto hospedada pelo app (arquivo exportado)? */
export const isStoredImageUrl = (url: string) => url.startsWith(supabase.storage.from(BUCKET).getPublicUrl('x').data.publicUrl.slice(0, -1))

/** Reaproveita a foto, depois de conferir que ela ainda existe. */
export async function reuseStoredImage(url: string): Promise<string> {
  const res = await fetch(url, { method: 'HEAD' }).catch(() => null)
  if (!res?.ok) throw new ImageError('Essa foto não existe mais no app.')
  return url
}

/** Apaga do Storage uma imagem que nenhum item usa (melhor esforço: falhas são ignoradas). */
export async function removeStoredImage(url: string): Promise<void> {
  const marker = `/${BUCKET}/`
  const i = url.indexOf(marker)
  if (i < 0) return
  // cópias de rascunho compartilham a URL: se um item publicado usa, fica
  const { data, error } = await supabase.from('items').select('id').contains('images', [url]).limit(1)
  if (error || data.length) return
  await supabase.storage.from(BUCKET).remove([decodeURIComponent(url.slice(i + marker.length).split('?')[0])]).catch(() => undefined)
}
