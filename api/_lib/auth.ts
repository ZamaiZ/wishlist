import { anonClient, serviceClient } from './supabase.js'

/** Códigos estáveis de falha de autenticação: aparecem no log do servidor e na resposta da API. */
export type AuthCode = 'no_token' | 'invalid_token' | 'no_email' | 'not_admin' | 'admin_lookup_failed'

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code: AuthCode | string = message,
    /** Detalhe técnico: só vai para o log do servidor, nunca para o cliente. */
    public detail?: string,
  ) {
    super(message)
    this.name = 'HttpError'
  }
}

export type AuthDeps = {
  getUser: (token: string) => Promise<{ user: { email?: string } | null; error?: string }>
  isAdminEmail: (email: string) => Promise<{ admin: boolean; error?: string }>
}

const defaultDeps = (): AuthDeps => ({
  getUser: async (token) => {
    const { data, error } = await anonClient().auth.getUser(token)
    return { user: data.user, error: error ? `${error.name}: ${error.message}` : undefined }
  },
  isAdminEmail: async (email) => {
    const { data, error } = await serviceClient().from('admins').select('email').eq('email', email).maybeSingle()
    // error preenchido = a consulta falhou (ex.: chave de serviço errada); data vazio sem erro = e-mail fora da lista.
    return { admin: !!data, error: error ? `${error.code ?? ''} ${error.message}`.trim() : undefined }
  },
})

/** Valida o JWT do Supabase e confere a allowlist `admins`. */
export async function requireAdmin(authHeader: string | undefined, deps: AuthDeps = defaultDeps()): Promise<{ email: string }> {
  const token = /^Bearer (\S+)$/i.exec(authHeader ?? '')?.[1]
  if (!token) throw new HttpError(401, 'unauthorized', 'no_token')
  let email: string | undefined
  try {
    const r = await deps.getUser(token)
    if (r.error) throw new HttpError(401, 'unauthorized', 'invalid_token', r.error)
    email = r.user?.email?.toLowerCase()
  } catch (e) {
    if (e instanceof HttpError) throw e
    throw new HttpError(401, 'unauthorized', 'invalid_token', e instanceof Error ? e.message : String(e))
  }
  if (!email) throw new HttpError(401, 'unauthorized', 'no_email')
  let lookup: { admin: boolean; error?: string }
  try {
    lookup = await deps.isAdminEmail(email)
  } catch (e) {
    throw new HttpError(500, 'internal', 'admin_lookup_failed', e instanceof Error ? e.message : String(e))
  }
  if (lookup.error) throw new HttpError(500, 'internal', 'admin_lookup_failed', lookup.error)
  if (!lookup.admin) throw new HttpError(403, 'forbidden', 'not_admin', `email=${email}`)
  return { email }
}
