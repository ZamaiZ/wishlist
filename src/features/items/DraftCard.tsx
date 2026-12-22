import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { FaChevronDown, FaClone, FaImage, FaTrash } from 'react-icons/fa6'
import { missingOf, stateOf, type ItemDraft } from '../../hooks/useDraftItems'
import { formatBRL } from '../../lib/format'
import { Reveal } from '../../motion/Reveal'
import type { Category } from '../../types'
import { ImageField } from './ImageField'
import { ItemFields } from './ItemFields'

type Props = {
  draft: ItemDraft
  index: number
  categories: Category[]
  canRemove: boolean
  onPatch: (p: Partial<ItemDraft>) => void
  onFiles: (files: File[]) => void
  onUrl: (url: string) => boolean
  onRemoveImage: (imgId: string) => void
  onMain: (imgId: string) => void
  onDuplicate: () => void
  onRemove: () => void
}

const STATE = { uploading: 'Enviando…', ready: 'Pronto', draft: 'Rascunho' } as const

/** Cartão de um item em preparo: cabeçalho recolhível e o formulário completo. */
export function DraftCard({ draft, index, categories, canRemove, onPatch, onFiles, onUrl, onRemoveImage, onMain, onDuplicate, onRemove }: Props) {
  const reduced = useReducedMotion() ?? false
  const state = stateOf(draft)
  const missing = missingOf(draft)
  const cover = draft.images.find((i) => i.status !== 'error')
  const panelId = `draft-${draft.id}`

  // imagem colada de qualquer ponto do cartão (texto segue normal nos campos)
  const onPaste = (e: React.ClipboardEvent) => {
    const files = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith('image/'))
    if (!files.length) return
    e.preventDefault()
    onFiles(files)
  }

  return (
    <article className={`draft ${draft.open ? 'is-open' : ''} state-${state}`} onPaste={onPaste}>
      <Reveal as="header" className="draft-head">
        <button type="button" className="draft-toggle" aria-expanded={draft.open} aria-controls={panelId} onClick={() => onPatch({ open: !draft.open })}>
          <span className="draft-thumb" aria-hidden="true">
            {cover ? <img src={cover.preview} alt="" referrerPolicy="no-referrer" /> : <FaImage />}
          </span>
          <span className="draft-summary">
            <b>{draft.title.trim() || `Item ${index + 1}`}</b>
            <small>
              {draft.priceCents != null ? formatBRL(draft.priceCents) : 'Sem preço'} · {STATE[state]}
              {state === 'draft' && missing.length > 0 && `: falta ${missing.join(', ')}`}
            </small>
          </span>
          <FaChevronDown className="draft-chevron" aria-hidden="true" />
        </button>
        <button type="button" className="icon-btn" aria-label={`Duplicar item ${index + 1}`} title="Duplicar" onClick={onDuplicate}>
          <FaClone aria-hidden="true" />
        </button>
        <button type="button" className="icon-btn is-danger" aria-label={`Remover item ${index + 1}`} title="Remover" disabled={!canRemove} onClick={onRemove}>
          <FaTrash aria-hidden="true" />
        </button>
      </Reveal>

      <AnimatePresence initial={false}>
        {draft.open && (
          <motion.div
            id={panelId}
            key="body"
            className="draft-body-wrap"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="draft-body">
              <Reveal>
                <ImageField images={draft.images} onFiles={onFiles} onUrl={onUrl} onRemove={onRemoveImage} onMain={onMain} />
              </Reveal>
              <ItemFields value={draft} categories={categories} onChange={onPatch} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  )
}
