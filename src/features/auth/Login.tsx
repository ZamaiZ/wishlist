import { useEffect, useState, type FormEvent } from 'react'
import { FaArrowRightToBracket, FaEnvelope } from 'react-icons/fa6'
import { Link, useNavigate } from 'react-router-dom'
import { authMessage } from '../../lib/authErrors'
import { supabase } from '../../lib/supabase'
import { Reveal } from '../../motion/Reveal'
import { AuthFrame, PasswordInput } from './AuthFrame'

export function Login() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const address = email.trim().toLowerCase()

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => data.session && navigate('/', { replace: true }))
  }, [navigate])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (pending || !address || !password) return
    setPending(true)
    setError(null)
    const { error: err } = await supabase.auth.signInWithPassword({ email: address, password })
    setPending(false)
    if (err) return setError(authMessage(err))
    navigate('/', { replace: true })
  }

  /** Link de acesso e recuperação respondem igual para qualquer e-mail (não revelam quem tem conta). */
  async function sendMail(kind: 'link' | 'reset') {
    if (pending) return
    if (!address) return setError('Informe o e-mail primeiro.')
    setPending(true)
    setError(null)
    setNotice(null)
    const { error: err } =
      kind === 'link'
        ? await supabase.auth.signInWithOtp({ email: address, options: { shouldCreateUser: false, emailRedirectTo: `${window.location.origin}/` } })
        : await supabase.auth.resetPasswordForEmail(address, { redirectTo: `${window.location.origin}/nova-senha` })
    setPending(false)
    if (err?.status === 429) return setError(authMessage(err))
    setNotice(kind === 'link' ? 'Se este e-mail tiver acesso, enviamos um link para entrar.' : 'Se este e-mail tiver conta, enviamos um link para definir uma senha nova.')
  }

  return (
    <AuthFrame
      title={
        <>
          Bom te <em>ver</em>
        </>
      }
      subtitle="Entre para abrir o seu caderno de desejos."
    >
      <form className="form" onSubmit={(e) => void submit(e)}>
        <Reveal>
          <label className="field">
            <span>E-mail</span>
            <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
        </Reveal>
        <Reveal>
          <PasswordInput label="Senha" value={password} onChange={setPassword} autoComplete="current-password" />
        </Reveal>
        {error && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}
        <div role="status">{notice && <p className="notice">{notice}</p>}</div>
        <Reveal>
          <button type="submit" className="btn btn-primary btn-block" disabled={pending || !password || !address}>
            <FaArrowRightToBracket aria-hidden="true" /> {pending ? 'Aguarde…' : 'Entrar'}
          </button>
        </Reveal>
        <Reveal>
          <button type="button" className="btn btn-ghost btn-block" disabled={pending} onClick={() => void sendMail('link')}>
            <FaEnvelope aria-hidden="true" /> Receber link de acesso
          </button>
        </Reveal>
        <Reveal className="auth-links">
          <button type="button" className="link-btn" onClick={() => void sendMail('reset')}>
            Esqueci a senha
          </button>
          <Link className="link-btn" to="/registro">
            Criar conta
          </Link>
        </Reveal>
      </form>
    </AuthFrame>
  )
}
