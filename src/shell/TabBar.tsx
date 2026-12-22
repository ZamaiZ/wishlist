import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Reveal } from '../motion/Reveal'
import { Overlay } from '../overlay/Overlay'
import { AccountPanel } from './Account'
import { initials, NAV } from './nav'

type Props = { email: string; onPassword: () => void; onSignOut: () => void }

/** Barra flutuante do celular: as áreas e o avatar, que abre a gaveta da conta. */
export function TabBar({ email, onPassword, onSignOut }: Props) {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const reduced = useReducedMotion() ?? false

  // trocou de área: a gaveta fecha sozinha
  useEffect(() => setOpen(false), [pathname])

  return (
    <>
      <motion.nav
        aria-label="Navegação"
        className="tabbar"
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={reduced ? { duration: 0.12 } : { type: 'spring', duration: 0.6, bounce: 0.14 }}
      >
        {NAV.map(({ to, label, Icon, end }) => (
          <Reveal key={to} y={10}>
            <NavLink to={to} end={end} className="tab">
              <Icon aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          </Reveal>
        ))}
        <Reveal y={10}>
          <button type="button" className="tab" aria-haspopup="dialog" aria-expanded={open} aria-label="Conta e preferências" onClick={() => setOpen(true)}>
            <span className="avatar avatar-sm" aria-hidden="true">
              {initials(email)}
            </span>
            <span>Conta</span>
          </button>
        </Reveal>
      </motion.nav>

      <Overlay open={open} onClose={() => setOpen(false)} title="Conta" variant="confirm">
        <AccountPanel
          email={email}
          onSignOut={onSignOut}
          onPassword={() => {
            setOpen(false)
            onPassword()
          }}
        />
      </Overlay>
    </>
  )
}
