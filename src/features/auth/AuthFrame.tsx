import { useState, type ReactNode } from 'react'
import { FaEye, FaEyeSlash } from 'react-icons/fa6'
import { Reveal } from '../../motion/Reveal'
import { ThemeSwitch } from '../../theme/ThemeSwitch'
import './auth.css'

/** Moldura das telas sem sessão: um "recibo" central, com o tema no canto. */
export function AuthFrame({ title, subtitle, children }: { title: ReactNode; subtitle: string; children?: ReactNode }) {
  return (
    <main className="auth">
      <div className="auth-theme">
        <ThemeSwitch />
      </div>
      <Reveal className="auth-paper" y={28}>
        <Reveal as="p" className="auth-brand">
          <em>W</em>ishlist
        </Reveal>
        <Reveal as="h1">{title}</Reveal>
        <Reveal as="p" className="muted auth-sub">
          {subtitle}
        </Reveal>
        {children}
      </Reveal>
    </main>
  )
}

export function PasswordInput({ label, value, onChange, autoComplete }: { label: string; value: string; onChange: (v: string) => void; autoComplete: string }) {
  const [show, setShow] = useState(false)
  return (
    <label className="field">
      <span>{label}</span>
      <div className="pw-input">
        <input type={show ? 'text' : 'password'} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} />
        <button type="button" className="pw-eye" aria-label={show ? `Ocultar ${label.toLowerCase()}` : `Mostrar ${label.toLowerCase()}`} aria-pressed={show} onClick={() => setShow((s) => !s)}>
          {show ? <FaEyeSlash aria-hidden="true" /> : <FaEye aria-hidden="true" />}
        </button>
      </div>
    </label>
  )
}
