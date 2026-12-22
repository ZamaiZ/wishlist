export type Priority = 1 | 2 | 3

export type Category = { id: string; name: string; icon: string; created_at: string }

export type Item = {
  id: string
  category_id: string | null
  title: string
  description: string | null
  price_cents: number | null
  images: string[]
  source_url: string | null
  priority: Priority
  purchased_at: string | null
  created_at: string
}

/** O que o app grava ao criar ou editar um item. */
export type ItemInput = Omit<Item, 'id' | 'created_at' | 'purchased_at'>

export const PRIORITIES: { id: Priority; label: string }[] = [
  { id: 1, label: 'Baixa' },
  { id: 2, label: 'Média' },
  { id: 3, label: 'Alta' },
]
