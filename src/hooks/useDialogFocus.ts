import { useEffect, useRef, type RefObject } from 'react'
import { useBackClose } from './useBackClose'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

const openDialogs: HTMLElement[] = [] // diálogos empilhados: só o do topo trata o teclado
let locks = 0 // contador: overlays podem fechar fora de ordem

/**
 * Comportamento de diálogo acessível: foco preso dentro de `ref`, Esc e voltar fecham, devolve o foco e trava o scroll do fundo.
 * `active` fica falso durante a animação de saída, para o voltar já não contar com este diálogo.
 */
export function useDialogFocus(ref: RefObject<HTMLElement | null>, onClose: () => boolean | void, active = true) {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  useBackClose(active, onClose)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const node = ref.current!
    if (locks++ === 0) document.body.style.overflow = 'hidden'
    ;(node.querySelector<HTMLElement>('[data-autofocus]') ?? node).focus({ preventScroll: true })

    openDialogs.push(node)
    const onKey = (e: KeyboardEvent) => {
      if (openDialogs[openDialogs.length - 1] !== node) return
      if (e.key === 'Escape') {
        e.stopPropagation()
        onCloseRef.current()
        return
      }
      if (e.key !== 'Tab') return
      const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE))
      if (items.length === 0) return e.preventDefault()
      const first = items[0]
      const last = items[items.length - 1]
      const current = document.activeElement
      if (e.shiftKey && (current === first || current === node || !node.contains(current))) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (current === last || !node.contains(current))) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      const i = openDialogs.indexOf(node)
      if (i >= 0) openDialogs.splice(i, 1)
      if (--locks === 0) document.body.style.overflow = ''
      previous?.focus?.({ preventScroll: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}
