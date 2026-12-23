import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { FaCheck, FaChevronDown, FaCircleExclamation, FaImage, FaRotateRight, FaSpinner, FaTrash, FaTriangleExclamation } from 'react-icons/fa6'
import type { ItemDraft, useDraftItems } from '../../../hooks/useDraftItems'
import { formatBRL } from '../../../lib/format'
import { isHttpUrl } from '../../../lib/imageUpload'
import { FIELD_LABEL, pendingPhotos, problemsOf, statusOf, withResolved, type ImportStatus, type PhotoRef, type ProblemField } from '../../../lib/importDraft'
import type { Category } from '../../../types'
import { ImageField } from '../ImageField'
import { ItemFields } from '../ItemFields'

const SKIP = { exists: 'Já está na lista', duplicate: 'Repetido no arquivo', example: 'Exemplo do modelo' } as const
const CHIP: Record<ImportStatus, string> = { skipped: 'Ignorado', error: 'Com erro', uploading: 'Enviando', warning: 'Conferir', ready: 'Pronto' }

export type Jump = { id: string; field: ProblemField; n: number }

type Props = {
  draft: ItemDraft
  categories: Category[]
  d: ReturnType<typeof useDraftItems>
  open: boolean
  jump: Jump | null
  onToggle: () => void
  onJump: (field: ProblemField) => void
  onRetry: () => void
}

export function ReviewRow({ draft, categories, d, open, jump, onToggle, onJump, onRetry }: Props) {
  const reduced = useReducedMotion() ?? false
  const ref = useRef<HTMLElement>(null)
  const meta = draft.meta!
  const status = statusOf(draft)
  const problems = meta.include ? problemsOf(draft) : []
  const warnings = meta.include ? meta.warnings : []
  const cover = draft.images.find((i) => i.status !== 'error')
  const category = categories.find((c) => c.id === draft.categoryId)
  const wrong = [...new Set(problems.map((p) => p.field))]

  // leva até o campo com problema, depois que o cartão termina de abrir
  useEffect(() => {
    if (!jump) return
    const t = window.setTimeout(
      () => {
        const box = ref.current?.querySelector<HTMLElement>(`[data-field="${jump.field}"]`) ?? ref.current
        box?.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' })
        const target = box?.querySelector<HTMLElement>('input, textarea, .chip, [tabindex="0"]')
        target?.focus({ preventScroll: true })
        if (!reduced) box?.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 420, delay: 180 })
      },
      reduced ? 0 : 340,
    )
    return () => window.clearTimeout(t)
  }, [jump, reduced])

  const setMeta = (patch: Partial<typeof meta>) => d.patch(draft.id, { meta: { ...meta, ...patch } })

  /** Desiste de fotos citadas no arquivo (ou as troca por outras). */
  function drop(refs: PhotoRef[]) {
    if (!refs.length) return
    refs.forEach((p) => p.imageId && draft.images.some((i) => i.id === p.imageId) && d.removeImage(draft.id, p.imageId))
    setMeta({ photos: meta.photos.filter((p) => !refs.includes(p)) })
  }

  const failed = pendingPhotos(draft)

  return (
    <article ref={ref} className={`draft imp-row is-${status} ${open ? 'is-open' : ''}`}>
      <header className="draft-head">
        <button
          type="button"
          role="checkbox"
          aria-checked={meta.include}
          className="imp-check"
          aria-label={`Importar ${draft.title || 'item sem nome'}`}
          onClick={() => setMeta({ include: !meta.include })}
        >
          <FaCheck aria-hidden="true" />
        </button>
        <button type="button" className="draft-toggle" aria-expanded={open} onClick={onToggle}>
          <span className="draft-thumb" aria-hidden="true">
            {cover ? <img src={cover.preview} alt="" referrerPolicy="no-referrer" /> : <FaImage />}
          </span>
          <span className="draft-summary">
            <b>{draft.title.trim() || 'Sem nome'}</b>
            <small>
              {draft.priceCents != null ? formatBRL(draft.priceCents) : 'Sem preço'} · {category?.name ?? 'Sem categoria'}
              {!meta.include && meta.skip && ` · ${SKIP[meta.skip]}`}
            </small>
          </span>
          <motion.span key={status} className={`imp-chip is-${status}`} initial={reduced ? false : { scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
            {status === 'uploading' && <FaSpinner aria-hidden="true" className="spin" />}
            {CHIP[status]}
          </motion.span>
          <FaChevronDown className="draft-chevron" aria-hidden="true" />
        </button>
      </header>

      {(problems.length > 0 || warnings.length > 0) && (
        <ul className="imp-problems">
          {problems.map((p, i) => (
            <li key={`e${i}`} className="is-error">
              <button type="button" onClick={() => onJump(p.field)}>
                <FaCircleExclamation aria-hidden="true" />
                <span>
                  <b>
                    Linha {p.line} · {FIELD_LABEL[p.field]}:
                  </b>{' '}
                  {p.message}
                </span>
              </button>
            </li>
          ))}
          {warnings.map((w, i) => (
            <li key={`w${i}`} className="is-warning">
              <button type="button" onClick={() => onJump(w.field ?? 'title')}>
                <FaTriangleExclamation aria-hidden="true" />
                <span>
                  <b>Linha {w.line}:</b> {w.message}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="body"
            className="draft-body-wrap"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className={`draft-body ${wrong.map((f) => `err-${f}`).join(' ')}`}>
              {(meta.price || failed.length > 0) && meta.include && (
                <div className="imp-fixes">
                  {meta.price && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => d.patch(draft.id, withResolved(draft, { priceCents: null }))}>
                      Salvar sem preço
                    </button>
                  )}
                  {failed.length > 0 && (
                    <>
                      {failed.some((p) => isHttpUrl(p.ref)) && (
                        <button type="button" className="btn btn-ghost btn-sm" onClick={onRetry}>
                          <FaRotateRight aria-hidden="true" /> Tentar os links de novo
                        </button>
                      )}
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => drop(failed)}>
                        Seguir sem {failed.length === 1 ? 'essa foto' : 'essas fotos'}
                      </button>
                    </>
                  )}
                </div>
              )}
              <div data-field="photos">
                <ImageField
                  images={draft.images}
                  onFiles={(files) => {
                    drop(failed.slice(0, files.length))
                    d.addFiles(draft.id, files)
                  }}
                  onUrl={(url) => {
                    const ok = d.addUrl(draft.id, url)
                    if (ok) drop(failed.slice(0, 1))
                    return ok
                  }}
                  onRemove={(imageId) => {
                    d.removeImage(draft.id, imageId)
                    if (meta.photos.some((p) => p.imageId === imageId)) setMeta({ photos: meta.photos.filter((p) => p.imageId !== imageId) })
                  }}
                  onMain={(imageId) => d.makeMain(draft.id, imageId)}
                />
              </div>
              <ItemFields value={draft} categories={categories} onChange={(patch) => d.patch(draft.id, withResolved(draft, patch))} />
              <button type="button" className="link-btn imp-remove" onClick={() => d.removeCard(draft.id)}>
                <FaTrash aria-hidden="true" /> Tirar da importação
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  )
}
