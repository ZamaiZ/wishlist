import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { FaPlus } from 'react-icons/fa6'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import { hasContent, type useDraftItems } from '../../hooks/useDraftItems'
import { useWishlist } from '../../hooks/useWishlist'
import { Reveal } from '../../motion/Reveal'
import { CategoriesTab } from '../categories/CategoriesTab'
import { PageHeader, Skeleton } from '../ui'
import { ItemsTab } from './ItemsTab'
import { NewItems } from './NewItems'

const TABS = [
  { id: 'itens', label: 'Itens' },
  { id: 'categorias', label: 'Categorias' },
] as const

export function ItemsPage() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('aba') === 'categorias' ? 'categorias' : 'itens'
  const { items, categories, error, reload } = useWishlist()
  const [creating, setCreating] = useState(false)
  const drafts = useOutletContext<ReturnType<typeof useDraftItems>>()
  const pending = drafts.drafts.filter(hasContent).length

  // `?novo=1` (vindo da visão geral) abre o cadastro e limpa o endereço
  useEffect(() => {
    if (params.get('novo') !== '1') return
    setCreating(true)
    const next = new URLSearchParams(params)
    next.delete('novo')
    setParams(next, { replace: true })
  }, [params, setParams])

  return (
    <>
      <PageHeader
        title={
          <>
            Caderno de <em>desejos</em>
          </>
        }
        subtitle="Tudo anotado, sem pressa."
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
            <FaPlus aria-hidden="true" /> Novo desejo
            {pending > 0 && (
              <span className="badge" title="Rascunho em andamento">
                {pending}
              </span>
            )}
          </button>
        }
      />
      <Reveal className="tabs" role="tablist" aria-label="Seções">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setParams(t.id === 'categorias' ? { aba: t.id } : {}, { replace: true })}>
            {tab === t.id && <motion.span layoutId="tab-pill" className="tab-pill" transition={{ type: 'spring', duration: 0.45, bounce: 0.15 }} />}
            <span>{t.label}</span>
          </button>
        ))}
      </Reveal>
      {error && (
        <div role="alert" className="alert retry">
          {error}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void reload()}>
            Tentar de novo
          </button>
        </div>
      )}
      {!items || !categories ? !error && <Skeleton /> : <div role="tabpanel">{tab === 'itens' ? <ItemsTab onNew={() => setCreating(true)} /> : <CategoriesTab />}</div>}
      <NewItems open={creating} onClose={() => setCreating(false)} d={drafts} />
    </>
  )
}
