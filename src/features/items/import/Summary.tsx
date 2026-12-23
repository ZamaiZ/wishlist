import { motion, useReducedMotion } from 'motion/react'
import { FaCheck, FaPencil } from 'react-icons/fa6'
import type { ItemDraft } from '../../../hooks/useDraftItems'
import { formatBRL } from '../../../lib/format'
import { useCountUp } from '../../../motion/useCountUp'
import { Reveal } from '../../../motion/Reveal'
import type { Category } from '../../../types'
import { iconOf } from '../../categories/icons'

/** Última olhada antes de gravar: quanto entra, onde, e o que fica de fora. */
export function ConfirmStep({ selected, categories, withError, skipped }: { selected: ItemDraft[]; categories: Category[]; withError: number; skipped: number }) {
  const total = useCountUp(selected.reduce((n, d) => n + (d.priceCents ?? 0), 0))
  const count = useCountUp(selected.length)
  const photos = selected.reduce((n, d) => n + d.images.filter((i) => i.status === 'ok').length, 0)
  const groups = [...categories, null]
    .map((c) => ({ c, n: selected.filter((d) => (categories.some((x) => x.id === d.categoryId) ? d.categoryId : null) === (c?.id ?? null)).length }))
    .filter((g) => g.n > 0)

  return (
    <div className="imp-confirm">
      <Reveal className="imp-metrics">
        <div>
          <b className="mono">{count}</b>
          <span>{selected.length === 1 ? 'item' : 'itens'}</span>
        </div>
        <div>
          <b className="mono">{formatBRL(total)}</b>
          <span>em desejos</span>
        </div>
        <div>
          <b className="mono">{photos}</b>
          <span>{photos === 1 ? 'foto' : 'fotos'}</span>
        </div>
      </Reveal>
      <ul className="imp-groups">
        {groups.map(({ c, n }, i) => {
          const Icon = iconOf(c?.icon)
          return (
            <Reveal as="li" key={c?.id ?? 'none'}>
              <span className="imp-group-icon">
                <Icon aria-hidden="true" />
              </span>
              <span>{c?.name ?? 'Sem categoria'}</span>
              <span className="imp-bar">
                <motion.i initial={{ width: 0 }} animate={{ width: `${(n / selected.length) * 100}%` }} transition={{ delay: 0.2 + i * 0.08, duration: 0.7, ease: [0.22, 1, 0.36, 1] }} />
              </span>
              <b className="mono">{n}</b>
            </Reveal>
          )
        })}
      </ul>
      {(withError > 0 || skipped > 0) && (
        <Reveal as="p" className="notice">
          Ficam de fora: {withError > 0 && `${withError} com erro (continuam na revisão)`}
          {withError > 0 && skipped > 0 && ' e '}
          {skipped > 0 && `${skipped} ${skipped === 1 ? 'ignorado' : 'ignorados'}`}.
        </Reveal>
      )}
    </div>
  )
}

const DOTS = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2
  const reach = i % 2 ? 96 : 68
  return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach }
})

export function DoneStep({ saved, left }: { saved: number; left: number }) {
  const reduced = useReducedMotion() ?? false
  return (
    <div className="imp-done" role="status">
      <div className="imp-burst">
        {!reduced &&
          DOTS.map((dot, i) => (
            <motion.i key={i} initial={{ x: 0, y: 0, opacity: 0, scale: 0 }} animate={{ x: dot.x, y: dot.y, opacity: [0, 1, 0], scale: [0, 1, 0.4] }} transition={{ delay: 0.35, duration: 0.9, ease: 'easeOut' }} />
          ))}
        <motion.span initial={reduced ? false : { scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 15 }}>
          <FaCheck aria-hidden="true" />
        </motion.span>
      </div>
      <Reveal as="h2">
        {saved} {saved === 1 ? 'desejo anotado' : 'desejos anotados'}. <em>gg</em>
      </Reveal>
      <Reveal as="p" className="muted">
        <FaPencil aria-hidden="true" /> Algo saiu errado? Toque no item na lista para editar.
      </Reveal>
      {left > 0 && (
        <Reveal as="p" className="notice">
          {left} {left === 1 ? 'item ficou' : 'itens ficaram'} na revisão, sem salvar.
        </Reveal>
      )}
    </div>
  )
}
