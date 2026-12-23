import { AnimatePresence, motion, useDragControls, useIsPresent, useReducedMotion, type PanInfo } from 'motion/react'
import { useId, useRef, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { FaXmark } from 'react-icons/fa6'
import { useDialogFocus } from '../hooks/useDialogFocus'
import { PHONE, useMedia } from '../hooks/useMedia'
import { Reveal } from '../motion/Reveal'
import { shouldDismiss } from './dismiss'
import '../styles/overlay.css'

export type OverlayProps = {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: ReactNode
  /** `full` ocupa a tela; `drawer` é a gaveta à direita; `confirm` é um painel pequeno. No celular todos sobem de baixo. */
  variant?: 'full' | 'drawer' | 'confirm'
  tools?: ReactNode
  /** Ocupa o lugar do título no cabeçalho; o `title` continua valendo para leitor de tela. */
  head?: ReactNode
  footer?: ReactNode
  /** Devolver `false` segura o overlay (quem chama mostra a pergunta). Vale para voltar, Esc, X, fundo e arraste. */
  canClose?: () => boolean
  children?: ReactNode
}

export function Overlay({ open, ...rest }: OverlayProps) {
  return createPortal(<AnimatePresence>{open && <Panel key="overlay" {...rest} />}</AnimatePresence>, document.body)
}

const EASE = [0.22, 1, 0.36, 1] as const

function Panel({ onClose, title, subtitle, variant = 'full', tools, head, footer, canClose, children }: Omit<OverlayProps, 'open'>) {
  const ref = useRef<HTMLDivElement>(null)
  const controls = useDragControls()
  const reduced = useReducedMotion() ?? false
  const phone = useMedia(PHONE)
  const present = useIsPresent()
  const titleId = useId()

  const close = () => {
    if (canClose && !canClose()) return false
    onClose()
    return true
  }
  useDialogFocus(ref, close, present)

  // só a alça e o cabeçalho arrastam: o conteúdo continua rolando normalmente
  const startDrag = (e: PointerEvent) => {
    if (!phone && e.pointerType === 'mouse') return
    if ((e.target as HTMLElement).closest('button, a, input, .tray')) return
    controls.start(e)
  }
  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (shouldDismiss(info.offset.y, info.velocity.y)) close()
  }

  const side = variant === 'drawer' && !phone
  const hidden = reduced ? { opacity: 0 } : phone ? { y: '105%' } : side ? { x: '100%' } : variant === 'confirm' ? { opacity: 0, y: 18, scale: 0.96 } : { opacity: 0, y: 44 }
  const transition = reduced ? { duration: 0.12 } : phone || side ? ({ type: 'spring', stiffness: 380, damping: 38, mass: 0.9 } as const) : { duration: 0.36, ease: EASE }

  return (
    <div className={`ov ov-${variant}`} style={{ pointerEvents: present ? 'auto' : 'none' }}>
      <motion.div className="ov-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0.1 : 0.28 }} onClick={close} />
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="ov-panel"
        initial={hidden}
        animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
        exit={hidden}
        transition={transition}
        drag={side ? false : 'y'}
        dragControls={controls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.03, bottom: 0.55 }}
        onDragEnd={onDragEnd}
      >
        <header className="ov-head" onPointerDown={startDrag}>
          <span className="ov-handle" aria-hidden="true" />
          {head ? (
            <div className="ov-custom">
              <h2 id={titleId} className="sr-only">
                {title}
              </h2>
              {head}
            </div>
          ) : (
            <Reveal className="ov-titles" y={12}>
              <h2 id={titleId}>{title}</h2>
              {subtitle && <p>{subtitle}</p>}
            </Reveal>
          )}
          <div className="ov-tools">
            {tools}
            <button type="button" className="icon-btn ov-x" aria-label="Fechar" title="Fechar (Esc)" onClick={close}>
              <FaXmark aria-hidden="true" />
            </button>
          </div>
        </header>
        <div className="ov-body">
          <div className="ov-inner">{children}</div>
        </div>
        {footer && <footer className="ov-foot">{footer}</footer>}
      </motion.div>
    </div>
  )
}
