import { FaArrowDownShortWide, FaMagnifyingGlass } from 'react-icons/fa6'
import type { SortKey, Status } from '../../lib/wishlist'
import { Reveal } from '../../motion/Reveal'
import type { Category } from '../../types'
import { iconOf } from '../categories/icons'

export type FilterState = { query: string; categoryId: string | 'none' | null; status: Status; sort: SortKey }

const STATUS: { id: Status; label: string }[] = [
  { id: 'pending', label: 'Por comprar' },
  { id: 'bought', label: 'Comprados' },
  { id: 'all', label: 'Todos' },
]
const SORTS: { id: SortKey; label: string }[] = [
  { id: 'priority', label: 'Prioridade' },
  { id: 'price-asc', label: 'Menor preço' },
  { id: 'price-desc', label: 'Maior preço' },
  { id: 'recent', label: 'Mais recentes' },
  { id: 'name', label: 'Nome' },
]

type Props = { value: FilterState; categories: Category[]; hasUncategorized: boolean; onChange: (patch: Partial<FilterState>) => void }

export function Filters({ value, categories, hasUncategorized, onChange }: Props) {
  return (
    <div className="filters">
      <Reveal className="filter-row">
        <label className="search">
          <FaMagnifyingGlass aria-hidden="true" />
          <input type="search" placeholder="Buscar" aria-label="Buscar desejo" value={value.query} onChange={(e) => onChange({ query: e.target.value })} />
        </label>
        {value.status !== 'bought' && (
          <label className="sort">
            <FaArrowDownShortWide aria-hidden="true" />
            <select aria-label="Ordenar por" value={value.sort} onChange={(e) => onChange({ sort: e.target.value as SortKey })}>
              {SORTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </Reveal>
      <Reveal className="segmented" role="group" aria-label="Situação">
        {STATUS.map((s) => (
          <button key={s.id} type="button" aria-pressed={value.status === s.id} onClick={() => onChange({ status: s.id })}>
            {s.label}
          </button>
        ))}
      </Reveal>
      <div className="chips" role="group" aria-label="Categoria">
        <Reveal as="span" y={8}>
          <button type="button" className="chip" aria-pressed={value.categoryId === null} onClick={() => onChange({ categoryId: null })}>
            Tudo
          </button>
        </Reveal>
        {categories.map((c) => {
          const Icon = iconOf(c.icon)
          return (
            <Reveal as="span" key={c.id} y={8}>
              <button type="button" className="chip" aria-pressed={value.categoryId === c.id} onClick={() => onChange({ categoryId: c.id })}>
                <Icon aria-hidden="true" /> {c.name}
              </button>
            </Reveal>
          )
        })}
        {hasUncategorized && categories.length > 0 && (
          <Reveal as="span" y={8}>
            <button type="button" className="chip" aria-pressed={value.categoryId === 'none'} onClick={() => onChange({ categoryId: 'none' })}>
              Sem categoria
            </button>
          </Reveal>
        )}
      </div>
    </div>
  )
}
