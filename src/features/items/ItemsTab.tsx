import { useState } from 'react'
import { FaHeart, FaMagnifyingGlass, FaPlus } from 'react-icons/fa6'
import { useWishlist } from '../../hooks/useWishlist'
import { formatBRL } from '../../lib/format'
import { byPurchase, filterItems, groupByCategory, NO_CATEGORY, receipt, sortItems } from '../../lib/wishlist'
import { Reveal } from '../../motion/Reveal'
import type { Item } from '../../types'
import { EmptyState } from '../ui'
import { Filters, type FilterState } from './Filters'
import { ItemRow } from './ItemRow'
import { ItemViewer } from './ItemViewer'
import { Receipt } from './Receipt'
import { usePurchase } from './usePurchase'

export function ItemsTab({ onNew }: { onNew: () => void }) {
  const { items, categories } = useWishlist()
  const purchase = usePurchase()
  const [openId, setOpenId] = useState<string | null>(null)
  const [filters, setFilters] = useState<FilterState>({ query: '', categoryId: null, status: 'pending', sort: 'priority' })

  if (!items || !categories) return null

  // categoria filtrada foi excluída: volta para "Tudo"
  const categoryId = filters.categoryId && filters.categoryId !== 'none' && !categories.some((c) => c.id === filters.categoryId) ? null : filters.categoryId
  const filtered = filterItems(items, { query: filters.query, categoryId, status: filters.status })
  const shown = filters.status === 'bought' ? byPurchase(filtered) : sortItems(filtered, filters.sort)

  const row = (item: Item) => (
    <ItemRow
      key={item.id}
      item={item}
      category={categories.find((c) => c.id === item.category_id)}
      done={purchase.isDone(item)}
      onOpen={() => setOpenId(item.id)}
      onToggle={() => void purchase.toggle(item)}
    />
  )

  const content =
    items.length === 0 ? (
      <EmptyState
        Icon={FaHeart}
        title="A primeira página está em branco"
        action={
          <button type="button" className="btn btn-primary" onClick={onNew}>
            <FaPlus aria-hidden="true" /> Anotar um desejo
          </button>
        }
      >
        Guarde aqui o que você quer comprar, com preço, link e foto.
      </EmptyState>
    ) : (
    <div className="ledger">
      <div className="ledger-list">
        <Filters
          value={{ ...filters, categoryId }}
          categories={categories}
          hasUncategorized={items.some((i) => !i.category_id)}
          onChange={(p) => setFilters((f) => ({ ...f, ...p }))}
        />
        {shown.length === 0 ? (
          <EmptyState Icon={FaMagnifyingGlass} title="Nada por aqui">
            {filters.status === 'bought' && !filters.query ? 'Nada foi comprado ainda.' : 'Tente outro nome ou mude o filtro.'}
          </EmptyState>
        ) : filters.status === 'bought' ? (
          <ul className="rows">{shown.map(row)}</ul>
        ) : (
          groupByCategory(shown, categories).map((g) => (
            <section key={g.category?.id ?? 'none'} className="group">
              <Reveal as="header" className="group-head">
                <h2>{g.category?.name ?? NO_CATEGORY}</h2>
                <span className="mono">{formatBRL(g.totalCents)}</span>
              </Reveal>
              <ul className="rows">{g.items.map(row)}</ul>
            </section>
          ))
        )}
      </div>
      <aside className="ledger-aside">
        <Receipt data={receipt(items, categories)} collapsible />
      </aside>
    </div>
    )

  return (
    <>
      {content}
      <ItemViewer id={openId} onClose={() => setOpenId(null)} purchase={purchase} />
    </>
  )
}
