import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { FaArrowRightFromBracket, FaChevronUp, FaKey } from 'react-icons/fa6'
import { useBackClose } from '../hooks/useBackClose'
import { Reveal } from '../motion/Reveal'
import { ThemeLabel, ThemeSwitch } from '../theme/ThemeSwitch'
import { initials } from './nav'

type PanelProps = { email: string; onPassword: () => void; onSignOut: () => void }

/** Conteúdo da conta (popover no desktop, gaveta no celular): quem é, tema, senha e sair. */
export function AccountPanel({ email, onPassword, onSignOut }: PanelProps) {
  return (
    <div className="acct-panel">
      <Reveal className="acct-who">
        <span className="avatar avatar-lg" aria-hidden="true">
          {initials(email)}
        </span>
        <span className="acct-id">
          <b>Minha conta</b>
          <small title={email}>{email || 'Conectado'}</small>
        </span>
      </Reveal>
      <Reveal className="acct-theme">
        <ThemeLabel />
        <ThemeSwitch />
      </Reveal>
      <Reveal>
        <button type="button" className="acct-item" onClick={onPassword}>
          <FaKey aria-hidden="true" /> Alterar senha
        </button>
      </Reveal>
      <Reveal>
        <button type="button" className="acct-item is-danger" onClick={onSignOut}>
          <FaArrowRightFromBracket aria-hidden="true" /> Sair
        </button>
      </Reveal>
    </div>
  )
}

/** Avatar do rodapé da sidebar: abre o popover da conta. */
export function AccountMenu({ email, collapsed, onPassword, onSignOut }: PanelProps & { collapsed: boolean }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion() ?? false
  useBackClose(open, () => setOpen(false))

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      root.current?.querySelector<HTMLElement>('.acct-trigger')?.focus()
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="acct" ref={root}>
      <button
        type="button"
        className={`acct-trigger ${open ? 'is-open' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Conta e preferências"
        data-tip={collapsed ? 'Conta' : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="avatar" aria-hidden="true">
          {initials(email)}
        </span>
        <span className="acct-label">
          <b>Minha conta</b>
          <small>{email || 'Conectado'}</small>
        </span>
        <FaChevronUp className="acct-chev" aria-hidden="true" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Conta"
            className="acct-pop"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: reduced ? 0.1 : 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <AccountPanel
              email={email}
              onSignOut={onSignOut}
              onPassword={() => {
                setOpen(false)
                onPassword()
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
