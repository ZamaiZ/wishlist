import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useRef } from 'react'
import { FaMoon, FaSun } from 'react-icons/fa6'
import { anchorOf, transitionTheme, type Anchor } from './transitionTheme'
import { useTheme } from './useTheme'

/** Nome do tema atual ("Tema claro" / "Tema escuro"); o texto troca com um deslize curto. */
export function ThemeLabel() {
  const dark = useTheme() === 'dark'
  const reduced = useReducedMotion() ?? false
  return (
    <span className="theme-label">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={dark ? 'dark' : 'light'}
          initial={reduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
          transition={{ duration: reduced ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
        >
          {dark ? 'Tema escuro' : 'Tema claro'}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/** Interruptor sol/lua. O tema novo nasce como um círculo a partir de onde o dedo ou o cursor tocou. */
export function ThemeSwitch({ compact = false }: { compact?: boolean }) {
  const theme = useTheme()
  const reduced = useReducedMotion() ?? false
  const anchor = useRef<Anchor | undefined>(undefined)
  const dark = theme === 'dark'
  const Icon = dark ? FaMoon : FaSun
  const spring = reduced ? { duration: 0 } : ({ type: 'spring', duration: 0.5, bounce: 0.18 } as const)

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Tema escuro"
      title={dark ? 'Ativar tema claro (Ctrl+Alt+T)' : 'Ativar tema escuro (Ctrl+Alt+T)'}
      data-theme-switch=""
      data-theme={theme}
      className={`theme-switch ${compact ? 'is-compact' : ''}`}
      onPointerDown={(e) => {
        anchor.current = { x: e.clientX, y: e.clientY }
      }}
      onClick={(e) => {
        const at = anchor.current ?? anchorOf(e.currentTarget)
        anchor.current = undefined
        transitionTheme(dark ? 'light' : 'dark', at)
      }}
    >
      {!compact && (
        <span className="theme-track" aria-hidden="true">
          <FaSun />
          <FaMoon />
        </span>
      )}
      <motion.span className="theme-thumb" aria-hidden="true" initial={false} animate={{ x: compact ? 0 : dark ? 30 : 0 }} transition={spring}>
        <motion.span key={theme} className="theme-thumb-ico" initial={reduced ? false : { opacity: 0, scale: 0.6, rotate: dark ? -70 : 70 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={spring}>
          <Icon />
        </motion.span>
      </motion.span>
    </button>
  )
}
