import { useRef, useState } from 'react'
import { fetchLinkPreview } from '../../../lib/linkPreview'
import type { DraftImage } from '../../../hooks/useDraftItems'
import type { Fields } from './ItemSheet'

export type Filled = 'title' | 'price' | 'photos'
type Live = { value: Fields; images: DraftImage[]; onChange: (patch: Partial<Fields>) => void; onUrl: (url: string) => boolean }

/** Estado mais recente de cada item: a resposta chega depois, e a ficha pode já estar mostrando outro. */
const live = new Map<string, Live>()

/** Preenche nome, preço e foto a partir do link da loja. Só o que está vazio. */
export function useLinkPreview(id: string, current: Live) {
  live.set(id, current)
  const [state, setState] = useState<'idle' | 'busy' | 'blocked'>('idle')
  const [filled, setFilled] = useState<Filled[]>([])
  const asked = useRef('')

  async function read(link: string) {
    asked.current = link
    setState('busy')
    setFilled([])
    const found = await fetchLinkPreview(link)
    const now = live.get(id)
    // link trocado no meio do caminho: a resposta já não vale
    if (asked.current !== link) return
    if (!now || now.value.sourceUrl.trim() !== link) return setState('idle')
    if (!found) return setState('blocked')

    const patch: Partial<Fields> = {}
    const got: Filled[] = []
    if (found.title && !now.value.title.trim()) {
      patch.title = found.title
      got.push('title')
    }
    if (found.priceCents != null && now.value.priceCents == null) {
      patch.priceCents = found.priceCents
      got.push('price')
    }
    const image = found.imageUrl && now.images.length === 0 ? found.imageUrl : null
    if (image) got.push('photos')
    if (got.length) now.onChange(patch)
    // a foto entra no quadro seguinte, já vendo o que o `onChange` acabou de gravar
    if (image) window.setTimeout(() => live.get(id)?.onUrl(image), 0)
    setFilled(got)
    setState('idle')
  }

  return { state, filled, read }
}
