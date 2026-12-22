import { FaCheck } from 'react-icons/fa6'
import { formatBRL } from '../../lib/format'
import { Reveal } from '../../motion/Reveal'
import type { Category, Item } from '../../types'
import { iconOf } from '../categories/icons'

type Props = { item: Item; category?: Category; done: boolean; onOpen: () => void; onToggle: () => void }

/** Linha do caderno: miniatura, título, pontilhado até o preço e o check. */
export function ItemRow({ item, category, done, onOpen, onToggle }: Props) {
  const Icon = iconOf(category?.icon)
  const note = [category?.name, item.priority === 3 ? 'prioridade alta' : null].filter(Boolean).join(' · ')
  return (
    <Reveal as="li" className={`row ${done ? 'is-done' : ''}`} y={12}>
      <button type="button" className="row-open" onClick={onOpen}>
        <span className="row-thumb" aria-hidden="true">
          {item.images[0] ? <img src={item.images[0]} alt="" loading="lazy" /> : <Icon />}
        </span>
        <span className="row-name">
          <b>{item.title}</b>
          {note && <small>{note}</small>}
        </span>
        <i className="row-lead" aria-hidden="true" />
        <span className={`row-price ${item.price_cents == null ? 'is-empty' : ''}`}>{item.price_cents == null ? 'sem preço' : formatBRL(item.price_cents)}</span>
      </button>
      <button type="button" className="row-check" aria-pressed={done} aria-label={done ? `Desfazer compra: ${item.title}` : `Marcar como comprado: ${item.title}`} title={done ? 'Desfazer compra' : 'Marcar como comprado'} onClick={onToggle}>
        <FaCheck aria-hidden="true" />
      </button>
    </Reveal>
  )
}
