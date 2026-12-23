import type { Category, Item } from '../types'

export type Status = 'pending' | 'bought' | 'all'
export type SortKey = 'priority' | 'price-asc' | 'price-desc' | 'recent' | 'name'
export type Group = { category: Category | null; items: Item[]; totalCents: number }
export type ReceiptData = {
  lines: { id: string | null; name: string; cents: number }[]
  pendingCents: number
  boughtCents: number
  pendingCount: number
  boughtCount: number
  /** Fatia do valor já comprada, de 0 a 1. */
  progress: number
}

export const NO_CATEGORY = 'Sem categoria'

/** Minúsculas e sem acento, para a busca achar "Cafe" em "Café". */
export const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

const total = (items: Item[]) => items.reduce((n, i) => n + (i.price_cents ?? 0), 0)

/** `categoryIds` vazio não filtra; `'none'` pega os sem categoria. */
export function filterItems(items: Item[], f: { query: string; categoryIds: string[]; status: Status }): Item[] {
  const q = plain(f.query.trim())
  return items.filter(
    (i) =>
      (f.status === 'all' || (f.status === 'bought') === !!i.purchased_at) &&
      (f.categoryIds.length === 0 || f.categoryIds.includes(i.category_id ?? 'none')) &&
      (!q || plain(`${i.title} ${i.description ?? ''}`).includes(q)),
  )
}

const recent = (a: Item, b: Item) => b.created_at.localeCompare(a.created_at)

/** Sem preço vai para o fim nos dois sentidos. */
const byPrice = (dir: 1 | -1) => (a: Item, b: Item) => {
  if (a.price_cents == null || b.price_cents == null) return a.price_cents == null ? (b.price_cents == null ? recent(a, b) : 1) : -1
  return (a.price_cents - b.price_cents) * dir || recent(a, b)
}

const COMPARE: Record<SortKey, (a: Item, b: Item) => number> = {
  priority: (a, b) => b.priority - a.priority || recent(a, b),
  'price-asc': byPrice(1),
  'price-desc': byPrice(-1),
  recent,
  name: (a, b) => a.title.localeCompare(b.title, 'pt-BR'),
}

export const sortItems = (items: Item[], key: SortKey): Item[] => [...items].sort(COMPARE[key])

/** Histórico: comprados do mais recente ao mais antigo. */
export const byPurchase = (items: Item[]): Item[] => items.filter((i) => i.purchased_at).sort((a, b) => b.purchased_at!.localeCompare(a.purchased_at!))

/** Grupos em ordem alfabética, "Sem categoria" por último, sem grupo vazio. Mantém a ordem dos itens recebidos. */
export function groupByCategory(items: Item[], categories: Category[]): Group[] {
  const known = new Set(categories.map((c) => c.id))
  const groups: Group[] = [...categories]
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    .map((category) => {
      const own = items.filter((i) => i.category_id === category.id)
      return { category, items: own, totalCents: total(own) }
    })
  const rest = items.filter((i) => !i.category_id || !known.has(i.category_id))
  groups.push({ category: null, items: rest, totalCents: total(rest) })
  return groups.filter((g) => g.items.length > 0)
}

export function receipt(items: Item[], categories: Category[]): ReceiptData {
  const pending = items.filter((i) => !i.purchased_at)
  const bought = items.filter((i) => i.purchased_at)
  const pendingCents = total(pending)
  const boughtCents = total(bought)
  const sum = pendingCents + boughtCents
  return {
    lines: groupByCategory(pending, categories)
      .filter((g) => g.totalCents > 0)
      .map((g) => ({ id: g.category?.id ?? null, name: g.category?.name ?? NO_CATEGORY, cents: g.totalCents })),
    pendingCents,
    boughtCents,
    pendingCount: pending.length,
    boughtCount: bought.length,
    progress: sum > 0 ? boughtCents / sum : 0,
  }
}

/** Destaques da visão geral: até 5 de cada. */
export function highlights(items: Item[]): { high: Item[]; recent: Item[]; bought: Item[] } {
  const pending = items.filter((i) => !i.purchased_at)
  return {
    high: sortItems(pending.filter((i) => i.priority === 3), 'recent').slice(0, 5),
    recent: sortItems(pending, 'recent').slice(0, 5),
    bought: byPurchase(items).slice(0, 5),
  }
}

/** Imagens do item excluído que nenhum outro item usa (cópias compartilham a mesma URL). */
export function orphanImages(gone: Item, others: Item[]): string[] {
  const used = new Set(others.filter((i) => i.id !== gone.id).flatMap((i) => i.images))
  return gone.images.filter((url) => !used.has(url))
}

/** Item aberto no detalhe: `gone` quando ele sumiu da lista já carregada (excluído em outro aparelho). */
export function openState(items: Item[] | null, id: string | null): { item: Item | null; gone: boolean } {
  if (!id || !items) return { item: null, gone: false }
  const item = items.find((i) => i.id === id) ?? null
  return { item, gone: !item }
}
