import { afterAll, describe, expect, it } from 'vitest'
import { ADMIN, as, mkCategory, mkItem, pool, rejects, withTx } from './helpers'

afterAll(() => pool.end())

const STRANGER = 'outro@example.test'
const newUser = `insert into auth.users (id, email, email_confirmed_at) values (gen_random_uuid(), $1, $2)`

describe('acesso', () => {
  it('anon não lê itens nem categorias', () =>
    withTx(async (c) => {
      await mkItem(c)
      await as(c, 'anon')
      await rejects(c, '42501', 'select * from public.items')
      await rejects(c, '42501', 'select * from public.categories')
    }))

  it('autenticado fora de admins não vê nem grava nada', () =>
    withTx(async (c) => {
      await mkItem(c)
      await as(c, 'authenticated', STRANGER)
      expect((await c.query('select * from public.items')).rowCount).toBe(0)
      await rejects(c, '42501', `insert into public.items (title) values ('x')`)
    }))

  it('admin cria, edita e exclui', () =>
    withTx(async (c) => {
      await as(c, 'authenticated', ADMIN)
      const id = await mkItem(c, { categoryId: await mkCategory(c) })
      expect((await c.query(`update public.items set purchased_at = now() where id = $1`, [id])).rowCount).toBe(1)
      expect((await c.query(`delete from public.items where id = $1`, [id])).rowCount).toBe(1)
    }))
})

describe('regras', () => {
  it('excluir categoria deixa o item sem categoria', () =>
    withTx(async (c) => {
      const cat = await mkCategory(c)
      const id = await mkItem(c, { categoryId: cat })
      await c.query('delete from public.categories where id = $1', [cat])
      expect((await c.query('select category_id from public.items where id = $1', [id])).rows[0].category_id).toBeNull()
    }))

  it('recusa nome de categoria repetido, com outra caixa ou espaços', () =>
    withTx(async (c) => {
      await mkCategory(c, 'Casa de teste')
      await rejects(c, '23505', `insert into public.categories (name) values ('  casa DE teste ')`)
    }))

  it('recusa prioridade 4, preço negativo e 9 imagens', () =>
    withTx(async (c) => {
      await rejects(c, '23514', `insert into public.items (title, priority) values ('x', 4)`)
      await rejects(c, '23514', `insert into public.items (title, price_cents) values ('x', -1)`)
      await rejects(c, '23514', `insert into public.items (title, images) values ('x', array_fill('a'::text, array[9]))`)
    }))
})

describe('cadastro', () => {
  it('e-mail fora de admins é recusado', () =>
    withTx(async (c) => {
      await expect(c.query(newUser, [STRANGER, null])).rejects.toThrow(/signup_not_allowed/)
    }))

  it('signup_open só vira false com conta confirmada', () =>
    withTx(async (c) => {
      const open = async () => (await c.query('select public.signup_open() as o')).rows[0].o
      await c.query('delete from auth.users')
      expect(await open()).toBe(true)
      await c.query(newUser, [ADMIN, null])
      expect(await open()).toBe(true)
      await c.query('update auth.users set email_confirmed_at = now() where email = $1', [ADMIN])
      await as(c, 'anon')
      expect(await open()).toBe(false)
    }))
})

describe('tempo real', () => {
  it('mudança em item e categoria envia broadcast no canal privado wishlist', () =>
    withTx(async (c) => {
      const count = async () => (await c.query(`select count(*)::int n from realtime.messages where topic = 'wishlist' and private`)).rows[0].n
      const before = await count()
      await mkItem(c, { categoryId: await mkCategory(c) })
      expect(await count()).toBe(before + 2)
    }))

  it('só o admin lê o canal wishlist', () =>
    withTx(async (c) => {
      await mkItem(c)
      const read = async (email: string) => {
        await as(c, 'authenticated', email)
        await c.query(`select set_config('realtime.topic', 'wishlist', true)`)
        return (await c.query(`select * from realtime.messages where topic = 'wishlist'`)).rowCount
      }
      expect(await read(STRANGER)).toBe(0)
      expect(await read(ADMIN)).toBeGreaterThan(0)
    }))
})

describe('imagens', () => {
  it('admin enxerga os arquivos do bucket (sem isso a exclusão falha em silêncio)', () =>
    withTx(async (c) => {
      await c.query(`insert into storage.objects (bucket_id, name) values ('item-images', 'items/teste.webp')`)
      const seen = async (email: string) => {
        await as(c, 'authenticated', email)
        return (await c.query(`select * from storage.objects where bucket_id = 'item-images' and name = 'items/teste.webp'`)).rowCount
      }
      expect(await seen(STRANGER)).toBe(0)
      expect(await seen(ADMIN)).toBe(1)
    }))
})
