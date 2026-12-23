import { useState } from 'react'
import { FaHeart, FaMagnifyingGlass, FaPlus } from 'react-icons/fa6'
import { useWishlist } from '../../hooks/useWishlist'
import { byPurchase, filterItems, groupByCategory, receipt, sortItems } from '../../lib/wishlist'
import type { Item } from '../../types'
import { EmptyState } from '../ui'
import { CategoryGroup } from './CategoryGroup'
import { Filters, type FilterState } from './Filters'
import { ItemRow } from './ItemRow'
import { ItemViewer } from './ItemViewer'
import { Receipt } from './Receipt'
import { usePurchase } from './usePurchase'

export function ItemsTab({ onNew }: { onNew: () => void }) {
  const { items, categories } = useWishlist()
  const purchase = usePurchase()
  const [openId, setOpenId] = useState<string | null>(null)
  const [filters, setFilters] = useState<FilterState>({ query: '', categoryIds: [], status: 'pending', sort: 'priority' })

  // só o que o usuário abriu ou fechou; o resto segue o padrão (tudo fechado)
  const [toggled, setToggled] = useState<Record<string, boolean>>({})

  if (!items || !categories) return null

  const searching = filters.query.trim() !== ''

  // categoria filtrada foi excluída: sai do filtro
  const categoryIds = filters.categoryIds.filter((id) => id === 'none' || categories.some((c) => c.id === id))
  const filtered = filterItems(items, { query: filters.query, categoryIds, status: filters.status })
  const counts: Record<string, number> = {}
  for (const i of filterItems(items, { query: '', categoryIds: [], status: filters.status })) {
    const id = i.category_id ?? 'none'
    counts[id] = (counts[id] ?? 0) + 1
  }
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
          value={{ ...filters, categoryIds }}
          categories={categories}
          counts={counts}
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
          groupByCategory(shown, categories).map((g) => {
            const id = g.category?.id ?? 'none'
            // na busca ou com uma categoria filtrada já abre, para o resultado não ficar escondido; essas escolhas ficam à parte
            const focused = searching || categoryIds.length > 0
            const key = focused ? `foco:${id}` : id
            const open = toggled[key] ?? focused
            return (
              <CategoryGroup key={id} group={g} open={open} onToggle={() => setToggled((t) => ({ ...t, [key]: !open }))}>
                {g.items.map(row)}
              </CategoryGroup>
            )
          })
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
