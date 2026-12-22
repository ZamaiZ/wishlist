import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { IconType } from 'react-icons'
import { FaCircleCheck, FaPaste, FaTriangleExclamation } from 'react-icons/fa6'
import { useBackClose } from '../../hooks/useBackClose'

type Labels = { idle: [string, string]; ok: [string, string]; empty: [string, string] }
type Props = { x: number; y: number; onPaste: () => Promise<boolean>; onClose: () => void; Icon?: IconType; labels?: Labels; aria?: string }

const PASTE_LABELS: Labels = {
  idle: ['Colar imagem', 'Da área de transferência'],
  ok: ['Imagem colada', 'Da área de transferência'],
  empty: ['Nada para colar', 'Copie uma imagem antes'],
}

const MENU_W = 220
const MENU_H = 64

/** Menu de contexto do toque longo (colar imagem; também serve para outras ações de um toque só, via `Icon`/`labels`). */
export function PasteMenu({ x, y, onPaste, onClose, Icon = FaPaste, labels = PASTE_LABELS, aria = 'Ações da imagem' }: Props) {
  const [state, setState] = useState<'idle' | 'busy' | 'ok' | 'empty'>('idle')
  const ref = useRef<HTMLDivElement>(null)
  useBackClose(true, onClose)

  // acima do dedo (a mão não cobre o menu); se faltar espaço, abaixo. Nunca fora da tela.
  const vw = window.innerWidth
  const left = Math.min(Math.max(12, x - MENU_W / 2), vw - MENU_W - 12)
  const above = y - MENU_H - 18 >= 12
  const top = above ? y - MENU_H - 18 : y + 22
  const originX = Math.min(Math.max(x - left, 0), MENU_W)

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
    // captura: o Esc fecha só este menu, não o overlay que está por baixo
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      onClose()
    }
    document.addEventListener('keydown', key, true)
    window.addEventListener('scroll', onClose, { passive: true, capture: true })
    return () => {
      document.removeEventListener('keydown', key, true)
      window.removeEventListener('scroll', onClose, { capture: true })
    }
  }, [onClose])

  useEffect(() => {
    if (state !== 'ok' && state !== 'empty') return
    const id = window.setTimeout(onClose, state === 'ok' ? 650 : 1800)
    return () => window.clearTimeout(id)
  }, [state, onClose])

  async function paste() {
    if (state === 'busy') return
    setState('busy')
    setState((await onPaste()) ? 'ok' : 'empty')
  }

  return createPortal(
    <div className="paste-scrim" onPointerDown={onClose} onContextMenu={(e) => e.preventDefault()}>
      <div
        ref={ref}
        role="menu"
        aria-label={aria}
        className={`paste-menu is-${above ? 'above' : 'below'}`}
        style={{ left, top, width: MENU_W, transformOrigin: `${originX}px ${above ? '100%' : '0'}` }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button type="button" role="menuitem" className={`paste-item is-${state}`} onClick={paste}>
          <span className="paste-ico" aria-hidden="true">
            {state === 'ok' ? <FaCircleCheck /> : state === 'empty' ? <FaTriangleExclamation /> : <Icon />}
          </span>
          <span className="paste-text">
            <b>{(state === 'ok' ? labels.ok : state === 'empty' ? labels.empty : labels.idle)[0]}</b>
            <small>{(state === 'ok' ? labels.ok : state === 'empty' ? labels.empty : labels.idle)[1]}</small>
          </span>
        </button>
      </div>
    </div>,
    document.body,
  )
}
