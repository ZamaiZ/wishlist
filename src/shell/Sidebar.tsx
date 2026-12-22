import { FaAnglesLeft, FaAnglesRight } from 'react-icons/fa6'
import { Link, NavLink } from 'react-router-dom'
import { Reveal } from '../motion/Reveal'
import { AccountMenu } from './Account'
import { NAV } from './nav'

type Props = { collapsed: boolean; onToggle: () => void; email: string; onPassword: () => void; onSignOut: () => void }

/** Sidebar do desktop: recolhe para só ícones (tooltip no hover/foco). Alça na borda e atalho Ctrl/Cmd + B. */
export function Sidebar({ collapsed, onToggle, email, onPassword, onSignOut }: Props) {
  return (
    <aside className={`sidebar ${collapsed ? 'is-collapsed' : ''}`} aria-label="Menu lateral">
      <button
        type="button"
        className="sidebar-toggle"
        aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
        aria-expanded={!collapsed}
        title={`${collapsed ? 'Expandir' : 'Recolher'} (Ctrl+B)`}
        onClick={onToggle}
      >
        {collapsed ? <FaAnglesRight aria-hidden="true" /> : <FaAnglesLeft aria-hidden="true" />}
      </button>

      <Reveal>
        <Link to="/" className="brand" aria-label="Wishlist: visão geral">
          <span className="brand-mark">W</span>
          <span className="brand-name">
            <em>W</em>ishlist
          </span>
        </Link>
      </Reveal>

      <nav aria-label="Áreas do app" className="side-nav">
        {NAV.map(({ to, label, Icon, end }) => (
          <Reveal key={to}>
            <NavLink to={to} end={end} className="side-link" data-tip={collapsed ? label : undefined} aria-label={label}>
              <Icon aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          </Reveal>
        ))}
      </nav>

      <Reveal className="side-foot">
        <AccountMenu email={email} collapsed={collapsed} onPassword={onPassword} onSignOut={onSignOut} />
      </Reveal>
    </aside>
  )
}
