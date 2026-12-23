import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useId, type ReactNode } from 'react'
import { FaChevronDown } from 'react-icons/fa6'
import { formatBRL } from '../../lib/format'
import { NO_CATEGORY, type Group } from '../../lib/wishlist'
import { Reveal } from '../../motion/Reveal'
import { iconOf } from '../categories/icons'

type Props = { group: Group; open: boolean; onToggle: () => void; children: ReactNode }

const EASE = [0.22, 1, 0.36, 1] as const

/** Categoria recolhível da listagem: cabeçalho com resumo e as linhas em sanfona. */
export function CategoryGroup({ group, open, onToggle, children }: Props) {
  const reduced = useReducedMotion() ?? false
  const panelId = useId()
  const Icon = iconOf(group.category?.icon)
  const count = group.items.length

  return (
    <section className={`group is-collapsible ${open ? 'is-open' : ''}`}>
      <Reveal as="header" className="group-head">
        <h2>
          <button type="button" className="group-toggle" aria-expanded={open} aria-controls={open ? panelId : undefined} onClick={onToggle}>
            <span className="group-icon" aria-hidden="true">
              <Icon />
            </span>
            <span className="group-title">
              <span className="group-name">{group.category?.name ?? NO_CATEGORY}</span>
              <small>{count === 1 ? '1 item' : `${count} itens`}</small>
            </span>
            <span className="group-total mono">{formatBRL(group.totalCents)}</span>
            <FaChevronDown className="group-chevron" aria-hidden="true" />
          </button>
        </h2>
      </Reveal>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panelId}
            key="body"
            className="group-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={
              reduced
                ? { duration: 0 }
                : { height: { duration: 0.45, ease: EASE }, opacity: { duration: 0.3, ease: 'easeOut' } }
            }
          >
            <ul className="rows">{children}</ul>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
