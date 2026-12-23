import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { FaArrowDownAZ, FaArrowTrendDown, FaArrowTrendUp, FaClockRotateLeft, FaFire, FaShapes, FaTag, FaXmark } from 'react-icons/fa6'
import type { IconType } from 'react-icons'
import { PHONE, useMedia } from '../../hooks/useMedia'
import { NO_CATEGORY, type SortKey, type Status } from '../../lib/wishlist'
import { Reveal } from '../../motion/Reveal'
import type { Category } from '../../types'
import { iconOf } from '../categories/icons'
import { Picker, type Option } from './toolbar/Picker'
import { SearchBox } from './toolbar/SearchBox'
import '../../styles/toolbar.css'

/** `categoryIds` vazio mostra tudo; `'none'` é "Sem categoria". */
export type FilterState = { query: string; categoryIds: string[]; status: Status; sort: SortKey }

const STATUS: { id: Status; label: string; short: string }[] = [
  { id: 'pending', label: 'Por comprar', short: 'Comprar' },
  { id: 'bought', label: 'Comprados', short: 'Feitos' },
  { id: 'all', label: 'Todos', short: 'Todos' },
]
const SORTS: { id: SortKey; label: string; Icon: IconType }[] = [
  { id: 'priority', label: 'Prioridade', Icon: FaFire },
  { id: 'price-asc', label: 'Menor preço', Icon: FaArrowTrendDown },
  { id: 'price-desc', label: 'Maior preço', Icon: FaArrowTrendUp },
  { id: 'recent', label: 'Mais recentes', Icon: FaClockRotateLeft },
  { id: 'name', label: 'Nome', Icon: FaArrowDownAZ },
]

const EASE = [0.22, 1, 0.36, 1] as const

type Props = {
  value: FilterState
  categories: Category[]
  /** Itens por categoria na situação atual (`'none'` para os sem categoria). */
  counts: Record<string, number>
  hasUncategorized: boolean
  onChange: (patch: Partial<FilterState>) => void
}

export function Filters({ value, categories, counts, hasUncategorized, onChange }: Props) {
  const phone = useMedia(PHONE)
  const reduced = useReducedMotion() ?? false
  const sortable = value.status !== 'bought'

  const options: Option[] = categories.map((c) => ({ id: c.id, label: c.name, Icon: iconOf(c.icon), hint: counts[c.id] ?? 0 }))
  if (hasUncategorized || value.categoryIds.includes('none')) options.push({ id: 'none', label: NO_CATEGORY, Icon: FaTag, hint: counts.none ?? 0 })
  const active = options.filter((o) => value.categoryIds.includes(o.id))

  return (
    <div className="filters">
      <Reveal className="tb-row">
        <div className="segmented tb-status" role="group" aria-label="Situação">
          {STATUS.map((s) => (
            <button key={s.id} type="button" aria-label={s.label} aria-pressed={value.status === s.id} onClick={() => onChange({ status: s.id })}>
              {value.status === s.id && <motion.span layoutId="status-pill" className="tab-pill" transition={reduced ? { duration: 0 } : { type: 'spring', duration: 0.45, bounce: 0.15 }} />}
              <span>{phone ? s.short : s.label}</span>
            </button>
          ))}
        </div>

        <div className="tb-actions" style={{ ['--after' as string]: (sortable ? 1 : 0) + (categories.length > 0 ? 1 : 0) }}>
          <SearchBox value={value.query} onChange={(query) => onChange({ query })} />
          <AnimatePresence initial={false}>
            {sortable && (
              <motion.div
                key="sort"
                className="tb-slot"
                initial={{ width: 0, marginLeft: -6, opacity: 0, scale: 0.4 }}
                animate={{ width: 44, marginLeft: 0, opacity: 1, scale: 1 }}
                exit={{ width: 0, marginLeft: -6, opacity: 0, scale: 0.4 }}
                transition={{ duration: reduced ? 0 : 0.35, ease: EASE }}
              >
                <Picker
                  title="Ordenar por"
                  Icon={SORTS.find((s) => s.id === value.sort)!.Icon}
                  options={SORTS}
                  selected={[value.sort]}
                  dot={value.sort !== 'priority'}
                  onChange={([sort]) => onChange({ sort: sort as SortKey })}
                />
              </motion.div>
            )}
          </AnimatePresence>
          {categories.length > 0 && (
            <Picker title="Categorias" Icon={FaShapes} options={options} selected={value.categoryIds} multiple badge={active.length} onChange={(categoryIds) => onChange({ categoryIds })} />
          )}
        </div>
      </Reveal>

      <AnimatePresence initial={false}>
        {active.length > 0 && (
          <motion.div
            key="active"
            className="tb-active"
            role="group"
            aria-label="Categorias filtradas"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.35, ease: EASE }}
          >
            <div className="chips">
              <AnimatePresence initial={false} mode="popLayout">
                {active.map((o) => (
                  <motion.button
                    key={o.id}
                    layout={!reduced}
                    type="button"
                    className="chip tb-chip"
                    aria-label={`Remover filtro ${o.label}`}
                    onClick={() => onChange({ categoryIds: value.categoryIds.filter((id) => id !== o.id) })}
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.6 }}
                    transition={{ type: 'spring', stiffness: 460, damping: 30 }}
                  >
                    <o.Icon aria-hidden="true" /> {o.label} <FaXmark className="tb-chip-x" aria-hidden="true" />
                  </motion.button>
                ))}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
