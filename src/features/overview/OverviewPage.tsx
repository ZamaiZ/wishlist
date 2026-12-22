import { useState } from 'react'
import { FaHeart, FaPlus } from 'react-icons/fa6'
import { Link } from 'react-router-dom'
import { useWishlist } from '../../hooks/useWishlist'
import { highlights, receipt } from '../../lib/wishlist'
import { Reveal } from '../../motion/Reveal'
import type { Item } from '../../types'
import { ItemRow } from '../items/ItemRow'
import { ItemViewer } from '../items/ItemViewer'
import { Receipt } from '../items/Receipt'
import { usePurchase } from '../items/usePurchase'
import { EmptyState, PageHeader, Skeleton } from '../ui'

export function OverviewPage() {
  const { items, categories, error, reload } = useWishlist()
  const purchase = usePurchase()
  const [openId, setOpenId] = useState<string | null>(null)

  const newLink = (
    <Link className="btn btn-primary" to="/desejos?novo=1">
      <FaPlus aria-hidden="true" /> Novo desejo
    </Link>
  )

  const header = (
    <PageHeader
      title={
        <>
          Visão <em>geral</em>
        </>
      }
      subtitle={new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
      actions={items?.length ? newLink : undefined}
    />
  )

  if (!items || !categories)
    return (
      <>
        {header}
        {error ? (
          <div role="alert" className="alert retry">
            {error}
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void reload()}>
              Tentar de novo
            </button>
          </div>
        ) : (
          <Skeleton />
        )}
      </>
    )

  const h = highlights(items)
  const section = (title: string, list: Item[], empty: string) => (
    <section className="group">
      <Reveal as="header" className="group-head">
        <h2>{title}</h2>
      </Reveal>
      {list.length === 0 ? (
        <Reveal as="p" className="muted group-empty">
          {empty}
        </Reveal>
      ) : (
        <ul className="rows">
          {list.map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              category={categories.find((c) => c.id === item.category_id)}
              done={purchase.isDone(item)}
              onOpen={() => setOpenId(item.id)}
              onToggle={() => void purchase.toggle(item)}
            />
          ))}
        </ul>
      )}
    </section>
  )

  return (
    <>
      {header}
      {items.length === 0 ? (
        <EmptyState Icon={FaHeart} title="A primeira página está em branco" action={newLink}>
          Guarde aqui o que você quer comprar, com preço, link e foto.
        </EmptyState>
      ) : (
        <div className="ledger is-overview">
          <aside className="ledger-aside">
            <Receipt data={receipt(items, categories)} />
          </aside>
          <div className="ledger-list">
            {section('Prioridade alta', h.high, 'Nada urgente por enquanto.')}
            {section('Anotados há pouco', h.recent, 'Tudo comprado.')}
            {section('Comprados por último', h.bought, 'Nada comprado ainda.')}
          </div>
        </div>
      )}
      <ItemViewer id={openId} onClose={() => setOpenId(null)} purchase={purchase} />
    </>
  )
}
