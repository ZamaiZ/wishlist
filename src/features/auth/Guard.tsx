import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { AuthFrame } from './AuthFrame'

type State = 'loading' | 'anon' | 'denied' | 'offline' | 'admin'

/** Só renderiza `children` para sessão válida cujo e-mail está na allowlist (RPC is_admin). */
export function Guard({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>('loading')
  // Depois de negar, o signOut() dispara SIGNED_OUT; isso não pode trocar a mensagem por um redirecionamento.
  const denied = useRef(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let alive = true
    async function check() {
      const { data } = await supabase.auth.getSession()
      if (!alive) return
      if (!data.session) return setState('anon')
      const { data: ok, error } = await supabase.rpc('is_admin')
      if (!alive) return
      if (error) return setState((s) => (s === 'admin' ? s : 'offline'))
      if (ok !== true) {
        denied.current = true
        setState('denied')
        void supabase.auth.signOut()
        return
      }
      setState('admin')
    }
    void check()
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT' && !denied.current) setState('anon')
      if (event === 'SIGNED_IN') {
        denied.current = false
        // fora do callback: chamar o Supabase aqui dentro trava o cadeado interno de sessão
        window.setTimeout(() => void check(), 0)
      }
    })
    return () => {
      alive = false
      sub.subscription.unsubscribe()
    }
  }, [attempt])

  if (state === 'loading')
    return (
      <p className="loading" role="status">
        Carregando…
      </p>
    )
  if (state === 'anon') return <Navigate to="/login" replace />
  if (state === 'offline')
    return (
      <AuthFrame title="Sem conexão" subtitle="Não foi possível confirmar o seu acesso agora.">
        <button
          type="button"
          className="btn btn-primary btn-block"
          onClick={() => {
            setState('loading')
            setAttempt((n) => n + 1)
          }}
        >
          Tentar de novo
        </button>
      </AuthFrame>
    )
  if (state === 'denied')
    return (
      <AuthFrame title="Sem acesso" subtitle="Não foi possível confirmar o acesso deste e-mail.">
        <button type="button" className="btn btn-ghost btn-block" onClick={() => void supabase.auth.signOut().then(() => window.location.assign('/login'))}>
          Voltar para a entrada
        </button>
      </AuthFrame>
    )
  return <>{children}</>
}
