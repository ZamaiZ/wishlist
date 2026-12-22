import { useState, type FormEvent } from 'react'
import { FaKey } from 'react-icons/fa6'
import { PasswordInput } from '../features/auth/AuthFrame'
import { authMessage } from '../lib/authErrors'
import { supabase } from '../lib/supabase'
import { Reveal } from '../motion/Reveal'

/** Troca de senha: confere a atual, define a nova e pede a confirmação. */
export function PasswordForm({ email, onDone }: { email: string; onDone: () => void }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const ready = !!email && !!current && next.length >= 8 && next !== current && again === next && !pending

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!ready) return
    setPending(true)
    setError(null)
    // A sessão aberta sozinha não prova que quem está no teclado conhece a senha.
    const { error: authErr } = await supabase.auth.signInWithPassword({ email, password: current })
    if (authErr) {
      setPending(false)
      return setError(authErr.status === 429 ? authMessage(authErr) : 'A senha atual está incorreta.')
    }
    const { error: updErr } = await supabase.auth.updateUser({ password: next })
    setPending(false)
    if (updErr) return setError(authMessage(updErr))
    onDone()
  }

  return (
    <form className="form" onSubmit={(e) => void submit(e)}>
      <Reveal>
        <PasswordInput label="Senha atual" value={current} onChange={setCurrent} autoComplete="current-password" />
      </Reveal>
      <Reveal>
        <PasswordInput label="Nova senha" value={next} onChange={setNext} autoComplete="new-password" />
        <small className={next && next.length < 8 ? 'field-error' : 'muted'}>Pelo menos 8 caracteres, diferente da atual.</small>
      </Reveal>
      <Reveal>
        <PasswordInput label="Confirmar nova senha" value={again} onChange={setAgain} autoComplete="new-password" />
        {again.length > 0 && again !== next && <small className="field-error">As senhas não são iguais.</small>}
      </Reveal>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      <Reveal>
        <button type="submit" className="btn btn-primary btn-block" disabled={!ready}>
          <FaKey aria-hidden="true" /> {pending ? 'Salvando…' : 'Salvar nova senha'}
        </button>
      </Reveal>
    </form>
  )
}
