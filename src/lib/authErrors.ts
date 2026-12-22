/** Mensagem em português para os erros do Supabase Auth. */
export function authMessage(e: { code?: string; status?: number; message: string }): string {
  if (e.status === 429) return 'Muitas tentativas. Aguarde um instante e tente de novo.'
  if (e.code === 'invalid_credentials') return 'E-mail ou senha incorretos.'
  if (e.code === 'signup_disabled') return 'O cadastro está encerrado.'
  if (e.code === 'email_not_confirmed') return 'Confirme o e-mail antes de entrar.'
  if (e.code === 'same_password') return 'A nova senha precisa ser diferente da anterior.'
  if (e.code === 'weak_password') return 'Senha fraca. Use pelo menos 8 caracteres.'
  // o gatilho `guard_signup` chega ao cliente como erro genérico do banco
  if (e.message.includes('Database error saving new user')) return 'Este e-mail não tem permissão para criar a conta.'
  return 'Não foi possível concluir. Tente de novo.'
}
