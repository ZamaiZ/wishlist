import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

const KEY = 'wishlist-theme'
const COLORS: Record<Theme, string> = { light: '#f4efdf', dark: '#0e1d18' }
const listeners = new Set<() => void>()
const media = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null

/** A escolha salva vale; sem escolha (ou com valor estranho), segue o sistema. */
export function resolveTheme(saved: string | null, prefersDark: boolean): Theme {
  if (saved === 'light' || saved === 'dark') return saved
  return prefersDark ? 'dark' : 'light'
}

function saved(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null // armazenamento bloqueado: segue o sistema
  }
}

let current: Theme = 'light'

/** Marca o <html> e a cor da barra do navegador. */
function paint(theme: Theme) {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.theme = theme
  document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute('content', COLORS[theme])
}

function apply(theme: Theme) {
  current = theme
  paint(theme)
  listeners.forEach((l) => l())
}

/** Grava a escolha e pinta. A animação é de `transitionTheme`. */
export function setTheme(next: Theme) {
  try {
    localStorage.setItem(KEY, next)
  } catch {
    /* sem persistência: vale só nesta visita */
  }
  apply(next)
}

export const getTheme = (): Theme => current

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}

export const useTheme = (): Theme => useSyncExternalStore(subscribe, getTheme, () => 'light')

// Aplica no carregamento do módulo, antes do primeiro render (a CSP não permite script inline no HTML).
if (media) {
  apply(resolveTheme(saved(), media.matches))
  media.addEventListener('change', () => {
    const s = saved()
    if (s !== 'light' && s !== 'dark') apply(media.matches ? 'dark' : 'light')
  })
}
