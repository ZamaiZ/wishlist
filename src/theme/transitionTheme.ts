import { flushSync } from 'react-dom'
import { setTheme, type Theme } from './useTheme'

export type Anchor = { x: number; y: number }

type ViewTransitionDocument = Document & { startViewTransition?: (update: () => void) => { finished: Promise<void> } }

export const anchorOf = (el: Pick<HTMLElement, 'getBoundingClientRect'>): Anchor => {
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}

/** Centro do primeiro switch visível (para o atalho de teclado). */
export function switchAnchor(): Anchor | undefined {
  for (const el of document.querySelectorAll<HTMLElement>('[data-theme-switch]')) {
    if (el.getClientRects().length > 0) return anchorOf(el)
  }
  return undefined
}

/**
 * Troca o tema com uma revelação circular a partir de `anchor` (View Transitions API).
 * Sem suporte: fade curto de cores. Com movimento reduzido: troca direta.
 */
export function transitionTheme(next: Theme, anchor?: Anchor) {
  const root = document.documentElement
  const doc = document as ViewTransitionDocument
  const apply = () => setTheme(next)

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return apply()

  if (typeof doc.startViewTransition !== 'function') {
    root.classList.add('is-theme-switching')
    apply()
    window.setTimeout(() => root.classList.remove('is-theme-switching'), 400)
    return
  }

  const w = window.innerWidth
  const h = window.innerHeight
  const x = anchor?.x ?? w / 2
  const y = anchor?.y ?? h / 2
  const radius = Math.ceil(Math.hypot(Math.max(x, w - x), Math.max(y, h - y)))
  root.style.setProperty('--reveal-x', `${x}px`)
  root.style.setProperty('--reveal-y', `${y}px`)
  root.style.setProperty('--reveal-radius', `${radius}px`)
  const clear = () => {
    root.style.removeProperty('--reveal-x')
    root.style.removeProperty('--reveal-y')
    root.style.removeProperty('--reveal-radius')
  }

  try {
    void doc.startViewTransition(() => flushSync(apply)).finished.then(clear, clear)
  } catch {
    clear()
    apply()
  }
}
