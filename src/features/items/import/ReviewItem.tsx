import { useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { FaCheck, FaCircleExclamation, FaRotateRight, FaTrash, FaTriangleExclamation } from 'react-icons/fa6'
import type { ItemDraft, useDraftItems } from '../../../hooks/useDraftItems'
import { isHttpUrl } from '../../../lib/imageUpload'
import { FIELD_LABEL, pendingPhotos, problemsOf, withResolved, type PhotoRef, type ProblemField } from '../../../lib/importDraft'
import type { Category } from '../../../types'
import { ItemSheet } from '../sheet/ItemSheet'

const SKIP = { exists: 'Já está na lista', duplicate: 'Repetido no arquivo', example: 'Exemplo do modelo' } as const

export type Jump = { id: string; field: ProblemField; n: number }

type Props = {
  draft: ItemDraft
  categories: Category[]
  d: ReturnType<typeof useDraftItems>
  jump: Jump | null
  onJump: (field: ProblemField) => void
  onRetry: () => void
  onRemove: () => void
}

/** O item selecionado na revisão: a mesma ficha do cadastro, com o que precisa de atenção em cima. */
export function ReviewItem({ draft, categories, d, jump, onJump, onRetry, onRemove }: Props) {
  const reduced = useReducedMotion() ?? false
  const ref = useRef<HTMLDivElement>(null)
  const meta = draft.meta!
  const problems = meta.include ? problemsOf(draft) : []
  const warnings = meta.include ? meta.warnings : []
  const failed = pendingPhotos(draft)

  // leva até o campo com problema e o sacode
  useEffect(() => {
    if (!jump) return
    const t = window.setTimeout(() => {
      const box = ref.current?.querySelector<HTMLElement>(`[data-field="${jump.field}"]`)
      if (!box) return
      box.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' })
      box.querySelector<HTMLElement>('input:not([type="file"]), textarea, button')?.focus({ preventScroll: true })
      if (!reduced) box.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 420, delay: 180 })
    }, 80)
    return () => window.clearTimeout(t)
  }, [jump, reduced])

  const setMeta = (patch: Partial<typeof meta>) => d.patch(draft.id, { meta: { ...meta, ...patch } })

  /** Desiste de fotos citadas no arquivo (ou as troca por outras). */
  function drop(refs: PhotoRef[]) {
    if (!refs.length) return
    refs.forEach((p) => p.imageId && draft.images.some((i) => i.id === p.imageId) && d.removeImage(draft.id, p.imageId))
    setMeta({ photos: meta.photos.filter((p) => !refs.includes(p)) })
  }

  const top = (
    <div className="imp-top">
      <button type="button" role="checkbox" aria-checked={meta.include} className="imp-include" onClick={() => setMeta({ include: !meta.include })}>
        <span className="imp-check" aria-hidden="true">
          <FaCheck />
        </span>
        Importar este item
        {!meta.include && meta.skip && <small>{SKIP[meta.skip]}</small>}
      </button>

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

      {meta.include && (meta.price || failed.length > 0) && (
        <div className="imp-fixes">
          {meta.price && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => d.patch(draft.id, withResolved(draft, { priceCents: null }))}>
              Salvar sem preço
            </button>
          )}
          {failed.some((p) => isHttpUrl(p.ref)) && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={onRetry}>
              <FaRotateRight aria-hidden="true" /> Tentar os links de novo
            </button>
          )}
          {failed.length > 0 && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => drop(failed)}>
              Seguir sem {failed.length === 1 ? 'essa foto' : 'essas fotos'}
            </button>
          )}
        </div>
      )}
    </div>
  )

  return (
    <div ref={ref}>
      <ItemSheet
        id={draft.id}
        value={draft}
        images={draft.images}
        categories={categories}
        top={top}
        wrong={[...new Set(problems.map((p) => p.field))]}
        onChange={(patch) => d.patch(draft.id, withResolved(draft, patch))}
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
      <button type="button" className="link-btn imp-remove" onClick={onRemove}>
        <FaTrash aria-hidden="true" /> Tirar da importação
      </button>
    </div>
  )
}
