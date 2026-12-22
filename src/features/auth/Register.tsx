import { useEffect, useState, type FormEvent } from 'react'
import { FaUserPlus } from 'react-icons/fa6'
import { Link, useNavigate } from 'react-router-dom'
import { authMessage } from '../../lib/authErrors'
import { supabase } from '../../lib/supabase'
import { Reveal } from '../../motion/Reveal'
import { AuthFrame, PasswordInput } from './AuthFrame'

export function Register() {
  const navigate = useNavigate()
  const [open, setOpen] = useState<boolean | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  useEffect(() => {
    let alive = true
    // se a consulta falhar, mostra o formulário: o banco continua sendo quem barra
    void supabase.rpc('signup_open').then(({ data, error: err }) => alive && setOpen(err ? true : data === true))
    return () => {
      alive = false
    }
  }, [])

  const short = password.length > 0 && password.length < 8
  const differ = again.length > 0 && again !== password
  const ready = !!email.trim() && password.length >= 8 && again === password && !pending

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!ready) return
    setPending(true)
    setError(null)
    const { data, error: err } = await supabase.auth.signUp({ email: email.trim().toLowerCase(), password, options: { emailRedirectTo: `${window.location.origin}/` } })
    setPending(false)
    if (err) return setError(authMessage(err))
    if (data.session) return navigate('/', { replace: true })
    setSent(true)
  }

  const back = (
    <Reveal className="auth-links">
      <Link className="link-btn" to="/login">
        Voltar para a entrada
      </Link>
    </Reveal>
  )

  return (
    <AuthFrame
      title={
        <>
          Primeira <em>página</em>
        </>
      }
      subtitle="Crie a única conta deste caderno."
    >
      {open === null ? (
        <p className="muted" role="status">
          Carregando…
        </p>
      ) : !open ? (
        <>
          <Reveal as="p" className="notice">
            O cadastro está encerrado.
          </Reveal>
          {back}
        </>
      ) : sent ? (
        <>
          <p className="notice" role="status">
            Confira o seu e-mail para confirmar a conta.
          </p>
          {back}
        </>
      ) : (
        <form className="form" onSubmit={(e) => void submit(e)}>
          <Reveal>
            <label className="field">
              <span>E-mail</span>
              <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
          </Reveal>
          <Reveal>
            <PasswordInput label="Senha" value={password} onChange={setPassword} autoComplete="new-password" />
            {short && <small className="field-error">Pelo menos 8 caracteres.</small>}
          </Reveal>
          <Reveal>
            <PasswordInput label="Confirmar senha" value={again} onChange={setAgain} autoComplete="new-password" />
            {differ && <small className="field-error">As senhas não são iguais.</small>}
          </Reveal>
          {error && (
            <p role="alert" className="alert">
              {error}
            </p>
          )}
          <Reveal>
            <button type="submit" className="btn btn-primary btn-block" disabled={!ready}>
              <FaUserPlus aria-hidden="true" /> {pending ? 'Criando…' : 'Criar conta'}
            </button>
          </Reveal>
          {back}
        </form>
      )}
    </AuthFrame>
  )
}
