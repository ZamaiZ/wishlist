import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import type { Category, Item } from '../types'

type Wishlist = { items: Item[] | null; categories: Category[] | null; error: string | null; reload: () => Promise<void> }

const Ctx = createContext<Wishlist>({ items: null, categories: null, error: null, reload: async () => {} })

export const useWishlist = () => useContext(Ctx)

const ITEM_COLUMNS = 'id,category_id,title,description,price_cents,images,source_url,priority,purchased_at,created_at'

/** Carrega itens e categorias e mantém tudo em dia pelo canal privado de broadcast. */
export function WishlistProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<{ items: Item[] | null; categories: Category[] | null }>({ items: null, categories: null })
  const [error, setError] = useState<string | null>(null)
  const latest = useRef(0)

  const reload = useCallback(async () => {
    const turn = ++latest.current
    const [items, categories] = await Promise.all([
      supabase.from('items').select(ITEM_COLUMNS).order('created_at', { ascending: false }),
      supabase.from('categories').select('id,name,icon,created_at').order('name'),
    ])
    if (turn !== latest.current) return // uma carga mais nova já saiu
    if (items.error || categories.error) return setError('Não foi possível carregar a lista. Confira a conexão.')
    setError(null)
    setData({ items: items.data as Item[], categories: categories.data as Category[] })
  }, [])

  useEffect(() => {
    let cancelled = false
    let timer = 0
    let channel: ReturnType<typeof supabase.channel> | null = null
    // várias mudanças juntas (publicar 5 itens) viram uma carga só
    const soon = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => void reload(), 120)
    }
    const onVisible = () => document.visibilityState === 'visible' && soon()

    void reload()
    void supabase.realtime.setAuth().then(() => {
      if (cancelled) return
      channel = supabase
        .channel('wishlist', { config: { private: true } })
        .on('broadcast', { event: '*' }, soon)
        // também ao reconectar: o que mudou enquanto estava fora
        .subscribe((status) => status === 'SUBSCRIBED' && soon())
    })
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', soon)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', soon)
      if (channel) void supabase.removeChannel(channel)
    }
  }, [reload])

  return <Ctx.Provider value={{ ...data, error, reload }}>{children}</Ctx.Provider>
}
