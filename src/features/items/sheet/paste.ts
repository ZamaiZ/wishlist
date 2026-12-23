import { ACCEPTED_IMAGE_TYPES, isHttpUrl } from '../../../lib/imageUpload'
import { parsePriceToCents } from '../../../lib/price'

export type Pasted = { kind: 'image'; url: string } | { kind: 'link'; url: string } | { kind: 'price'; cents: number }

const IMAGE_PATH = /\.(jpe?g|png|webp|gif|avif)$/i

/** Para onde vai um texto colado: link de imagem vira foto, outro link vira o da loja, "R$ …" vira preço. */
export function routePaste(text: string): Pasted | null {
  const t = text.trim()
  if (!/\s/.test(t) && isHttpUrl(t)) return { kind: IMAGE_PATH.test(new URL(t).pathname) ? 'image' : 'link', url: t }
  if (!/^R\$\s*\d[\d.,]*$/i.test(t)) return null
  const cents = parsePriceToCents(t)
  return cents == null ? null : { kind: 'price', cents }
}

export const imagesOf = (files: FileList | File[] | null | undefined) => Array.from(files ?? []).filter((f) => f.type.startsWith('image/'))

/** Lê a área de transferência: imagem copiada (arquivo) ou link de imagem. `false` quando não há nada aproveitável. */
export async function readClipboardImage(onFiles: (files: File[]) => void, onUrl: (url: string) => boolean): Promise<boolean> {
  try {
    for (const item of await navigator.clipboard.read()) {
      const type = item.types.find((t) => ACCEPTED_IMAGE_TYPES.includes(t)) ?? item.types.find((t) => t.startsWith('image/'))
      if (type) {
        const blob = await item.getType(type)
        onFiles([new File([blob], `colada.${type.split('/')[1]}`, { type })])
        return true
      }
      if (item.types.includes('text/plain')) {
        const text = (await (await item.getType('text/plain')).text()).trim()
        if (isHttpUrl(text) && onUrl(text)) return true
      }
    }
  } catch {
    /* permissão negada ou área vazia */
  }
  return false
}
