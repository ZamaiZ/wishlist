import { useEffect, useState } from 'react'
import { useWishlist } from '../../hooks/useWishlist'
import { deleteItem } from '../../lib/api'
import { openState } from '../../lib/wishlist'
import { Confirm } from '../../overlay/Confirm'
import { useToast } from '../../overlay/Toast'
import type { Item } from '../../types'
import { ItemDetail } from './ItemDetail'
import { ItemEditor } from './ItemEditor'
import type { usePurchase } from './usePurchase'

type Props = { id: string | null; onClose: () => void; purchase: ReturnType<typeof usePurchase> }

/** Detalhe, edição e exclusão do desejo aberto. */
export function ItemViewer({ id, onClose, purchase }: Props) {
  const { items, categories, reload } = useWishlist()
  const toast = useToast()
  const { item, gone } = openState(items, id)
  const [last, setLast] = useState<Item | null>(null)
  if (item && item !== last) setLast(item) // a animação de saída ainda precisa do conteúdo
  const [editor, setEditor] = useState<{ n: number; item: Item; open: boolean } | null>(null)
  const [deleting, setDeleting] = useState(false)
  const shown = item ?? last

  const close = () => {
    setDeleting(false)
    setEditor((e) => e && { ...e, open: false })
    onClose()
  }

  // excluído em outro aparelho com o overlay aberto
  useEffect(() => {
    if (!gone) return
    toast('Este desejo foi excluído.')
    close()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gone])

  async function remove() {
    if (!shown) return
    const error = await deleteItem(shown, items ?? [])
    if (error) {
      setDeleting(false)
      return toast(error, 'error')
    }
    close() // antes de recarregar, para não avisar "excluído em outro aparelho"
    toast('Desejo excluído.')
    await reload()
  }

  if (!shown) return null
  return (
    <>
      <ItemDetail
        key={shown.id}
        open={!!item}
        item={shown}
        category={categories?.find((c) => c.id === shown.category_id)}
        done={purchase.isDone(shown)}
        onClose={close}
        onToggle={() => void purchase.toggle(shown)}
        onEdit={() => setEditor((e) => ({ n: (e?.n ?? 0) + 1, item: shown, open: true }))}
        onDelete={() => setDeleting(true)}
      />
      {editor && <ItemEditor key={editor.n} item={editor.item} open={editor.open} onClose={() => setEditor((e) => e && { ...e, open: false })} />}
      <Confirm open={deleting} title="Excluir desejo?" message={`“${shown.title}” será removido. Isso não pode ser desfeito.`} confirmLabel="Excluir" danger onClose={() => setDeleting(false)} onConfirm={remove} />
    </>
  )
}
