import type { Category, Item, ItemInput } from '../types'
import { removeStoredImage } from './imageUpload'
import { supabase } from './supabase'
import { orphanImages } from './wishlist'

/* Todas as gravações devolvem `null` em caso de sucesso ou a mensagem de erro. */

export function categoryError(code?: string): string {
  return code === '23505' ? 'Já existe uma categoria com esse nome.' : 'Não foi possível salvar a categoria.'
}

/** 23503: a categoria escolhida foi excluída em outro aparelho. */
const itemError = (code: string | undefined, fallback: string) => (code === '23503' ? 'A categoria escolhida não existe mais. Escolha outra.' : fallback)

export async function insertItems(rows: ItemInput[]): Promise<string | null> {
  const { error } = await supabase.from('items').insert(rows)
  return error ? itemError(error.code, `Não foi possível salvar. Confira a conexão e tente de novo. [${error.code || 'rede'}]`) : null
}

export async function updateItem(id: string, patch: Partial<ItemInput>): Promise<string | null> {
  const { data, error } = await supabase.from('items').update(patch).eq('id', id).select('id')
  if (error) return itemError(error.code, 'Não foi possível salvar. Tente de novo.')
  return data.length ? null : 'Este desejo não existe mais.'
}

export async function deleteItem(item: Item, all: Item[]): Promise<string | null> {
  const { error } = await supabase.from('items').delete().eq('id', item.id)
  if (error) return 'Não foi possível excluir.'
  void Promise.all(orphanImages(item, all).map(removeStoredImage))
  return null
}

export async function setPurchased(id: string, bought: boolean): Promise<string | null> {
  const { error } = await supabase
    .from('items')
    .update({ purchased_at: bought ? new Date().toISOString() : null })
    .eq('id', id)
  return error ? 'Não foi possível atualizar o item.' : null
}

export async function createCategory(name: string, icon: string): Promise<string | null> {
  const { error } = await supabase.from('categories').insert({ name: name.trim(), icon })
  return error ? categoryError(error.code) : null
}

export async function updateCategory(id: string, patch: Partial<Pick<Category, 'name' | 'icon'>>): Promise<string | null> {
  const { error } = await supabase.from('categories').update(patch.name ? { ...patch, name: patch.name.trim() } : patch).eq('id', id)
  return error ? categoryError(error.code) : null
}

export async function deleteCategory(id: string): Promise<string | null> {
  const { error } = await supabase.from('categories').delete().eq('id', id)
  return error ? 'Não foi possível excluir a categoria.' : null
}
