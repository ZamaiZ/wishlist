import type { IconType } from 'react-icons'
import { FaHeart, FaHouse } from 'react-icons/fa6'

export type NavItem = { to: string; label: string; Icon: IconType; end?: boolean }

/** Áreas do app: a sidebar e a barra do celular leem esta lista. */
export const NAV: NavItem[] = [
  { to: '/', label: 'Visão geral', Icon: FaHouse, end: true },
  { to: '/desejos', label: 'Desejos', Icon: FaHeart },
]

export function initials(email: string) {
  const name = email.split('@')[0] ?? ''
  const parts = name.split(/[._\-+\s]+/).filter(Boolean)
  if (parts.length === 0) return 'EU'
  return (parts[0][0] + (parts[1]?.[0] ?? parts[0][1] ?? '')).toUpperCase()
}
