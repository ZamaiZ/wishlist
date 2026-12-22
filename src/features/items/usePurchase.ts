import { useState } from 'react'
import { useWishlist } from '../../hooks/useWishlist'
import { setPurchased } from '../../lib/api'
import { useToast } from '../../overlay/Toast'
import type { Item } from '../../types'

/** Comprar e desfazer: a linha muda na hora e só sai da lista depois de o risco aparecer. */
export function usePurchase() {
  const { reload } = useWishlist()
  const toast = useToast()
  const [pending, setPending] = useState<Record<string, boolean>>({})

  const isDone = (item: Item) => pending[item.id] ?? !!item.purchased_at

  async function toggle(item: Item) {
    if (item.id in pending) return
    const bought = !item.purchased_at
    setPending((p) => ({ ...p, [item.id]: bought }))
    const [error] = await Promise.all([setPurchased(item.id, bought), new Promise((r) => setTimeout(r, 650))])
    if (error) toast(error, 'error')
    else toast(bought ? 'Riscado da lista.' : 'Voltou para a lista.')
    await reload()
    setPending((p) => {
      const next = { ...p }
      delete next[item.id]
      return next
    })
  }

  return { isDone, toggle }
}
