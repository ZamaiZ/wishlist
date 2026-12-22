import pg from 'pg'
import { expect } from 'vitest'

/** Postgres do Supabase local (`pnpm exec supabase start`). */
export const pool = new pg.Pool({ connectionString: 'postgres://postgres:postgres@127.0.0.1:56322/postgres', max: 8 })

export const ADMIN = 'admin@example.test'

/** Roda `fn` numa transação que sempre é desfeita no fim: os testes não deixam rastro. */
export async function withTx(fn: (c: pg.PoolClient) => Promise<void>): Promise<void> {
  const c = await pool.connect()
  try {
    await c.query('begin')
    await fn(c)
  } finally {
    await c.query('rollback').catch(() => {})
    c.release()
  }
}

/** Assume um papel do Supabase dentro da transação (e o e-mail do JWT, para `is_admin()`). */
export async function as(c: pg.PoolClient, role: 'anon' | 'authenticated' | 'postgres', email?: string): Promise<void> {
  await c.query('reset role')
  if (role === 'postgres') return
  await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(email ? { role, email } : { role })])
  await c.query(`set local role ${role}`)
}

/** Espera o erro do Postgres sem derrubar a transação do teste. */
export async function rejects(c: pg.PoolClient, code: string, sql: string, params: unknown[] = []): Promise<void> {
  await c.query('savepoint r')
  await expect(c.query(sql, params)).rejects.toMatchObject({ code })
  await c.query('rollback to savepoint r')
}

let seq = 0
const uniq = () => `${Date.now().toString(36)}${(seq++).toString(36)}`

export async function mkCategory(c: pg.PoolClient, name = `Cat ${uniq()}`): Promise<string> {
  const { rows } = await c.query(`insert into public.categories (name) values ($1) returning id`, [name])
  return rows[0].id
}

export async function mkItem(c: pg.PoolClient, o: { title?: string; categoryId?: string | null } = {}): Promise<string> {
  const { rows } = await c.query(`insert into public.items (title, category_id) values ($1, $2) returning id`, [o.title ?? `Item ${uniq()}`, o.categoryId ?? null])
  return rows[0].id
}
