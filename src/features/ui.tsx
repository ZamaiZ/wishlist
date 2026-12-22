import type { ReactNode } from 'react'
import type { IconType } from 'react-icons'
import { Reveal } from '../motion/Reveal'

export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        <Reveal as="h1">{title}</Reveal>
        {subtitle && (
          <Reveal as="p" className="muted">
            {subtitle}
          </Reveal>
        )}
      </div>
      {actions && <Reveal className="page-actions">{actions}</Reveal>}
    </header>
  )
}

export function EmptyState({ Icon, title, children, action }: { Icon: IconType; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <Reveal as="span" className="empty-icon">
        <Icon aria-hidden="true" />
      </Reveal>
      <Reveal as="h2">{title}</Reveal>
      {children && (
        <Reveal as="p" className="muted">
          {children}
        </Reveal>
      )}
      {action && <Reveal>{action}</Reveal>}
    </div>
  )
}

export function Skeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="skeleton" role="status" aria-label="Carregando">
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  )
}
