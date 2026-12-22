import { useState } from 'react'
import { FaPlus, FaRotateLeft, FaTrash } from 'react-icons/fa6'
import { MAX_DRAFTS, publishDrafts, stateOf, type useDraftItems } from '../../hooks/useDraftItems'
import { useWishlist } from '../../hooks/useWishlist'
import { insertItems } from '../../lib/api'
import { Reveal } from '../../motion/Reveal'
import { Confirm } from '../../overlay/Confirm'
import { Overlay } from '../../overlay/Overlay'
import { useToast } from '../../overlay/Toast'
import { DraftCard } from './DraftCard'

type Props = { open: boolean; onClose: () => void; d: ReturnType<typeof useDraftItems> }

/** Cadastro de vários desejos de uma vez. O rascunho é salvo sozinho neste navegador. */
export function NewItems({ open, onClose, d }: Props) {
  const { categories, reload } = useWishlist()
  const toast = useToast()
  const [publishing, setPublishing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [discard, setDiscard] = useState(false)

  const list = categories ?? []
  const ready = d.drafts.filter((x) => stateOf(x) === 'ready').length
  const uploading = d.drafts.filter((x) => stateOf(x) === 'uploading').length
  const incomplete = d.drafts.length - ready - uploading
  const first = d.drafts[0]
  const pristine = d.drafts.length === 1 && !first.title && first.images.length === 0 && !first.description && first.priceCents == null && !first.sourceUrl

  async function publish() {
    if (ready === 0 || publishing || !categories) return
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

  return (
    <>
      <Overlay
        open={open}
        onClose={onClose}
        canClose={() => !publishing}
        title="Novo desejo"
        subtitle="Anote quantos quiser de uma vez."
        footer={
          <>
            <div className="publish-info" aria-live="polite">
              <b>{ready}</b> {ready === 1 ? 'pronto' : 'prontos'}
              {!pristine && incomplete > 0 && <> · {incomplete} sem título</>}
              {uploading > 0 && <> · {uploading} enviando</>}
            </div>
            {!pristine && (
              <button type="button" className="icon-btn is-danger" aria-label="Descartar rascunho" title="Descartar rascunho" disabled={publishing} onClick={() => setDiscard(true)}>
                <FaTrash aria-hidden="true" />
              </button>
            )}
            <button type="button" className="btn btn-primary" disabled={publishing || !categories || ready === 0 || uploading > 0} onClick={() => void publish()}>
              {publishing ? 'Salvando…' : ready > 1 ? `Salvar ${ready}` : 'Salvar'}
            </button>
          </>
        }
      >
        {d.restored && !pristine && (
          <Reveal className="notice restore">
            <FaRotateLeft aria-hidden="true" />
            <span>Rascunho recuperado.</span>
            <button type="button" className="link-btn" onClick={d.dismissRestored}>
              Ok
            </button>
          </Reveal>
        )}
        {error && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}
        <div className="drafts">
          {d.drafts.map((x, i) => (
            <DraftCard
              key={x.id}
              draft={x}
              index={i}
              categories={list}
              canRemove={d.drafts.length > 1 || !pristine}
              onPatch={(p) => d.patch(x.id, p)}
              onFiles={(f) => d.addFiles(x.id, f)}
              onUrl={(u) => d.addUrl(x.id, u)}
              onRemoveImage={(imgId) => d.removeImage(x.id, imgId)}
              onMain={(imgId) => d.makeMain(x.id, imgId)}
              onDuplicate={() => d.duplicate(x.id)}
              onRemove={() => d.removeCard(x.id)}
            />
          ))}
          <Reveal>
            <button type="button" className="add-card" onClick={d.addCard} disabled={d.drafts.length >= MAX_DRAFTS}>
              <FaPlus aria-hidden="true" /> Adicionar outro
            </button>
          </Reveal>
        </div>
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
