import { useState } from 'react'
import { FaPen, FaPlus, FaTag, FaTrash } from 'react-icons/fa6'
import { useWishlist } from '../../hooks/useWishlist'
import { deleteCategory } from '../../lib/api'
import { formatBRL } from '../../lib/format'
import { Reveal } from '../../motion/Reveal'
import { Confirm } from '../../overlay/Confirm'
import { useToast } from '../../overlay/Toast'
import type { Category } from '../../types'
import { EmptyState } from '../ui'
import { CategoryEditor } from './CategoryEditor'
import { iconOf } from './icons'

export function CategoriesTab() {
  const { items, categories, reload } = useWishlist()
  const toast = useToast()
  const [editor, setEditor] = useState<{ n: number; category: Category | null; open: boolean } | null>(null)
  const [deleting, setDeleting] = useState<{ category: Category; open: boolean } | null>(null)

  if (!items || !categories) return null

  const edit = (category: Category | null) => setEditor((e) => ({ n: (e?.n ?? 0) + 1, category, open: true }))
  const closeDelete = () => setDeleting((d) => d && { ...d, open: false })

  async function remove() {
    if (!deleting) return
    const error = await deleteCategory(deleting.category.id)
    closeDelete()
    if (error) return toast(error, 'error')
    toast('Categoria excluída.')
    await reload()
  }

  const newButton = (
    <button type="button" className="btn btn-ghost" onClick={() => edit(null)}>
      <FaPlus aria-hidden="true" /> Nova categoria
    </button>
  )

  return (
    <div className="categories">
      {categories.length === 0 ? (
        <EmptyState Icon={FaTag} title="Nenhuma categoria" action={newButton}>
          Separe os desejos por assunto: cozinha, tecnologia, viagem…
        </EmptyState>
      ) : (
        <>
          <Reveal className="categories-top">{newButton}</Reveal>
          <ul className="cat-list">
            {categories.map((c) => {
              const Icon = iconOf(c.icon)
              const own = items.filter((i) => i.category_id === c.id)
              const pending = own.filter((i) => !i.purchased_at)
              return (
                <Reveal as="li" key={c.id} className="cat">
                  <span className="cat-icon">
                    <Icon aria-hidden="true" />
                  </span>
                  <button type="button" className="cat-open" onClick={() => edit(c)}>
                    <b>{c.name}</b>
                    <small>
                      {own.length} {own.length === 1 ? 'item' : 'itens'} · {formatBRL(pending.reduce((n, i) => n + (i.price_cents ?? 0), 0))} a comprar
                    </small>
                  </button>
                  <button type="button" className="icon-btn" aria-label={`Editar ${c.name}`} title="Editar" onClick={() => edit(c)}>
                    <FaPen aria-hidden="true" />
                  </button>
                  <button type="button" className="icon-btn is-danger" aria-label={`Excluir ${c.name}`} title="Excluir" onClick={() => setDeleting({ category: c, open: true })}>
                    <FaTrash aria-hidden="true" />
                  </button>
                </Reveal>
              )
            })}
          </ul>
        </>
      )}
      {editor && <CategoryEditor key={editor.n} category={editor.category} open={editor.open} onClose={() => setEditor((e) => e && { ...e, open: false })} />}
      <Confirm
        open={!!deleting?.open}
        title="Excluir categoria?"
        message={`“${deleting?.category.name ?? ''}” será excluída. Os itens vão para Sem categoria.`}
        confirmLabel="Excluir"
        danger
        onClose={closeDelete}
        onConfirm={remove}
      />
    </div>
  )
}
