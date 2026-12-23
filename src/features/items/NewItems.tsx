import { useEffect, useRef, useState } from 'react'
import { FaClone, FaPlus, FaRotateLeft, FaTrash } from 'react-icons/fa6'
import { MAX_DRAFTS, publishDrafts, stateOf, type ItemDraft, type useDraftItems } from '../../hooks/useDraftItems'
import { useWishlist } from '../../hooks/useWishlist'
import { insertItems } from '../../lib/api'
import { isHttpUrl } from '../../lib/imageUpload'
import { Confirm } from '../../overlay/Confirm'
import { Overlay } from '../../overlay/Overlay'
import { useToast } from '../../overlay/Toast'
import { ItemSheet } from './sheet/ItemSheet'
import { Tray, type TrayStatus } from './sheet/Tray'

type Props = { open: boolean; onClose: () => void; d: ReturnType<typeof useDraftItems> }

function trayStatus(x: ItemDraft): TrayStatus {
  const link = x.sourceUrl.trim()
  if (x.images.some((i) => i.status === 'error') || (link && !isHttpUrl(link))) return 'error'
  const state = stateOf(x)
  return state === 'uploading' ? 'uploading' : state === 'ready' ? 'ready' : 'warning'
}

/** Cadastro de um ou vários desejos. O rascunho é salvo sozinho neste navegador. */
export function NewItems({ open, onClose, d }: Props) {
  const { categories, reload } = useWishlist()
  const toast = useToast()
  const [publishing, setPublishing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [discard, setDiscard] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)

  const list = categories ?? []
  const ready = d.drafts.filter((x) => stateOf(x) === 'ready').length
  const uploading = d.drafts.filter((x) => stateOf(x) === 'uploading').length
  const first = d.drafts[0]
  const pristine = d.drafts.length === 1 && !first.title && first.images.length === 0 && !first.description && first.priceCents == null && !first.sourceUrl
  const active = d.drafts.find((x) => x.id === activeId) ?? d.drafts.find((x) => x.open) ?? first
  const many = d.drafts.length > 1
  const index = d.drafts.indexOf(active)

  // cartão novo (adicionado ou duplicado) já entra em foco
  const known = useRef(new Set(d.drafts.map((x) => x.id)))
  useEffect(() => {
    const fresh = d.drafts.find((x) => !known.current.has(x.id))
    known.current = new Set(d.drafts.map((x) => x.id))
    if (fresh) setActiveId(fresh.id)
  }, [d.drafts])

  async function publish() {
    if (ready === 0 || uploading > 0 || publishing || !categories) return
    setPublishing(true)
    setError(null)
    const result = await publishDrafts(d.drafts, new Set(list.map((c) => c.id)), insertItems)
    setPublishing(false)
    if (result.error) return setError(result.error)
    const left = d.drafts.length - result.publishedIds.length
    d.removePublished(result.publishedIds)
    toast(result.publishedIds.length === 1 ? 'Desejo anotado.' : `${result.publishedIds.length} desejos anotados.`)
    void reload()
    if (left === 0) onClose()
  }

  function remove() {
    if (!many) return setDiscard(true)
    setActiveId((d.drafts[index + 1] ?? d.drafts[index - 1]).id)
    d.removeCard(active.id)
  }

  return (
    <>
      <Overlay
        open={open}
        onClose={onClose}
        canClose={() => !publishing}
        title="Novo desejo"
        variant="drawer"
        footer={
          <>
            <button type="button" className="icon-btn" aria-label="Duplicar item" title="Duplicar" disabled={pristine || d.drafts.length >= MAX_DRAFTS} onClick={() => d.duplicate(active.id)}>
              <FaClone aria-hidden="true" />
            </button>
            <button type="button" className="icon-btn is-danger" aria-label={many ? 'Excluir este item' : 'Descartar rascunho'} title={many ? 'Excluir este item' : 'Descartar rascunho'} disabled={pristine || publishing} onClick={remove}>
              <FaTrash aria-hidden="true" />
            </button>
            <span className="spacer" />
            <span className="sh-hint">Ctrl + Enter</span>
            <button type="button" className="btn btn-ghost" disabled={d.drafts.length >= MAX_DRAFTS} onClick={d.addCard}>
              <FaPlus aria-hidden="true" /> Outro
            </button>
            <button type="button" className="btn btn-primary" disabled={publishing || !categories || ready === 0 || uploading > 0} onClick={() => void publish()}>
              {publishing ? 'Salvando…' : uploading > 0 ? 'Enviando…' : ready > 1 ? `Salvar ${ready}` : 'Salvar'}
            </button>
          </>
        }
      >
        {many && (
          <Tray
            items={d.drafts.map((x, i) => ({ id: x.id, label: x.title.trim() || `Item ${i + 1}`, cover: x.images.find((img) => img.status !== 'error')?.preview, status: trayStatus(x) }))}
            selected={active.id}
            onSelect={setActiveId}
            onAdd={d.drafts.length < MAX_DRAFTS ? d.addCard : undefined}
          />
        )}
        {d.restored && !pristine && (
          <div className="notice restore">
            <FaRotateLeft aria-hidden="true" />
            <span>Rascunho recuperado.</span>
            <button type="button" className="link-btn" onClick={d.dismissRestored}>
              Ok
            </button>
          </div>
        )}
        {error && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}
        <ItemSheet
          key={active.id}
          id={active.id}
          value={active}
          images={active.images}
          categories={list}
          autoFocus
          onChange={(p) => d.patch(active.id, p)}
          onFiles={(f) => d.addFiles(active.id, f)}
          onUrl={(u) => d.addUrl(active.id, u)}
          onRemove={(imgId) => d.removeImage(active.id, imgId)}
          onMain={(imgId) => d.makeMain(active.id, imgId)}
          onSubmit={() => void publish()}
        />
        {many && (
          <button type="button" className="link-btn sh-all" onClick={() => setDiscard(true)}>
            Descartar tudo
          </button>
        )}
      </Overlay>

      <Confirm
        open={discard}
        title="Descartar o rascunho?"
        message="Os itens em preparo e as imagens enviadas serão apagados. Isso não pode ser desfeito."
        confirmLabel="Descartar"
        danger
        onClose={() => setDiscard(false)}
        onConfirm={() => {
          d.discardAll()
          setDiscard(false)
        }}
      />
    </>
  )
}
