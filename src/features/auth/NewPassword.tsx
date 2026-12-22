import { useEffect, useState, type FormEvent } from 'react'
import { FaKey } from 'react-icons/fa6'
import { Link, useNavigate } from 'react-router-dom'
import { authMessage } from '../../lib/authErrors'
import { supabase } from '../../lib/supabase'
import { Reveal } from '../../motion/Reveal'
import { AuthFrame, PasswordInput } from './AuthFrame'

/** Aberta pelo link de "Esqueci a senha": o link já entra com a sessão. */
export function NewPassword() {
  const navigate = useNavigate()
  const [session, setSession] = useState<boolean | null>(null)
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    void supabase.auth.getSession().then(({ data }) => alive && setSession(!!data.session))
    return () => {
      alive = false
    }
  }, [])

  const ready = password.length >= 8 && again === password && !pending

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!ready) return
    setPending(true)
    setError(null)
    const { error: err } = await supabase.auth.updateUser({ password })
    setPending(false)
    if (err) return setError(authMessage(err))
    navigate('/', { replace: true })
  }

  return (
    <AuthFrame
      title={
        <>
          Senha <em>nova</em>
        </>
      }
      subtitle="Escolha uma senha com pelo menos 8 caracteres."
    >
      {session === false ? (
        <>
          <p className="alert" role="alert">
            Este link expirou. Peça outro na tela de entrada.
          </p>
          <Reveal className="auth-links">
            <Link className="link-btn" to="/login">
              Voltar para a entrada
            </Link>
          </Reveal>
        </>
      ) : (
        <form className="form" onSubmit={(e) => void submit(e)}>
          <Reveal>
            <PasswordInput label="Nova senha" value={password} onChange={setPassword} autoComplete="new-password" />
          </Reveal>
          <Reveal>
            <PasswordInput label="Confirmar senha" value={again} onChange={setAgain} autoComplete="new-password" />
            {again.length > 0 && again !== password && <small className="field-error">As senhas não são iguais.</small>}
          </Reveal>
          {error && (
            <p role="alert" className="alert">
              {error}
            </p>
          )}
          <Reveal>
            <button type="submit" className="btn btn-primary btn-block" disabled={!ready || session === null}>
              <FaKey aria-hidden="true" /> {pending ? 'Salvando…' : 'Salvar senha'}
            </button>
          </Reveal>
        </form>
      )}
    </AuthFrame>
  )
}
