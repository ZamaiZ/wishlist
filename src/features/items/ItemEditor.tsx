import { useEffect, useRef, useState } from 'react'
import { MAX_IMAGES, type DraftImage } from '../../hooks/useDraftItems'
import { useWishlist } from '../../hooks/useWishlist'
import { updateItem } from '../../lib/api'
import { ImageError, isHttpUrl, rehostImageUrl, removeStoredImage, uploadImageFile } from '../../lib/imageUpload'
import { Confirm } from '../../overlay/Confirm'
import { Overlay } from '../../overlay/Overlay'
import { useToast } from '../../overlay/Toast'
import type { Item } from '../../types'
import { ItemSheet, type Fields } from './sheet/ItemSheet'

const toFields = (i: Item): Fields => ({ title: i.title, description: i.description ?? '', priceCents: i.price_cents, sourceUrl: i.source_url ?? '', categoryId: i.category_id, priority: i.priority })
const toImages = (i: Item): DraftImage[] => i.images.map((url) => ({ id: crypto.randomUUID(), url, preview: url, status: 'ok' }))

/** Edição de um desejo. O estado nasce do item ao abrir (o pai troca a `key` a cada abertura). */
export function ItemEditor({ item, open, onClose }: { item: Item; open: boolean; onClose: () => void }) {
  const { categories, reload } = useWishlist()
  const toast = useToast()
  const [fields, setFields] = useState(() => toFields(item))
  const [images, setImages] = useState(() => toImages(item))
  const [asking, setAsking] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const uploaded = useRef(new Set<string>()) // enviadas nesta edição
  const gone = useRef(false) // fechou sem salvar: o que ainda estiver subindo é apagado ao chegar

  const urls = images.filter((i) => i.status === 'ok' && i.url).map((i) => i.url as string)
  const uploading = images.some((i) => i.status === 'uploading')
  const dirty = JSON.stringify([fields, urls]) !== JSON.stringify([toFields(item), item.images]) || uploading
  const badLink = fields.sourceUrl.trim() !== '' && !isHttpUrl(fields.sourceUrl.trim())
  const ready = !!fields.title.trim() && !badLink && !uploading && !saving

  const discardUploads = () => {
    gone.current = true
    uploaded.current.forEach((url) => void removeStoredImage(url))
  }
  // fechado por fora (item excluído em outro aparelho): não deixa arquivo solto
  const saved = useRef(false)
  useEffect(() => {
    if (!open && !saved.current) discardUploads()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  function addImage(preview: string, job: () => Promise<string>) {
    if (images.length >= MAX_IMAGES) return
    const id = crypto.randomUUID()
    setImages((all) => (all.length >= MAX_IMAGES ? all : [...all, { id, url: null, preview, status: 'uploading' }]))
    job().then(
      (url) => {
        if (preview.startsWith('blob:')) URL.revokeObjectURL(preview)
        if (gone.current) return void removeStoredImage(url)
        uploaded.current.add(url)
        setImages((all) => all.map((i) => (i.id === id ? { ...i, url, preview: url, status: 'ok' } : i)))
      },
      (e: unknown) => setImages((all) => all.map((i) => (i.id === id ? { ...i, status: 'error', error: e instanceof ImageError ? e.message : 'Não foi possível enviar a imagem.' } : i))),
    )
  }

  async function save() {
    if (!ready) return
    setSaving(true)
    setError(null)
    const ids = new Set((categories ?? []).map((c) => c.id))
    const err = await updateItem(item.id, {
      title: fields.title.trim(),
      description: fields.description.trim() || null,
      price_cents: fields.priceCents,
      source_url: fields.sourceUrl.trim() || null,
      category_id: fields.categoryId && ids.has(fields.categoryId) ? fields.categoryId : null,
      priority: fields.priority,
      images: urls,
    })
    setSaving(false)
    if (err) return setError(err)
    saved.current = true
    // o que saiu do item (ou subiu e foi retirado antes de salvar) é apagado
    new Set([...item.images, ...uploaded.current]).forEach((url) => !urls.includes(url) && void removeStoredImage(url))
    toast('Desejo atualizado.')
    await reload()
    onClose()
  }

  return (
    <>
      <Overlay
        open={open}
        onClose={onClose}
        title="Editar desejo"
        variant="drawer"
        canClose={() => {
          if (saving) return false // fechar agora apagaria imagens que estão sendo gravadas
          if (!dirty) return true
          setAsking(true)
          return false
        }}
        footer={
          <>
            <span className="spacer" />
            <span className="sh-hint">Ctrl + Enter</span>
            <button type="button" className="btn btn-primary" disabled={!ready} onClick={() => void save()}>
              {saving ? 'Salvando…' : uploading ? 'Enviando…' : 'Salvar'}
            </button>
          </>
        }
      >
        {error && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}
        <ItemSheet
          id={`edit:${item.id}`}
          value={fields}
          images={images}
          categories={categories ?? []}
          onChange={(p) => setFields((f) => ({ ...f, ...p }))}
          onFiles={(files) => files.forEach((f) => addImage(URL.createObjectURL(f), () => uploadImageFile(f)))}
          onUrl={(u) => {
            const url = u.trim()
            if (!isHttpUrl(url)) return false
            addImage(url, () => rehostImageUrl(url))
            return true
          }}
          onRemove={(id) => setImages((all) => all.filter((i) => i.id !== id))}
          onMain={(id) => setImages((all) => [...all.filter((i) => i.id === id), ...all.filter((i) => i.id !== id)])}
          onSubmit={() => void save()}
        />
      </Overlay>

      <Confirm
        open={asking && open}
        title="Descartar alterações?"
        message="O que você mudou neste desejo não foi salvo."
        confirmLabel="Descartar"
        danger
        onClose={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false)
          onClose()
        }}
      />
    </>
  )
}
