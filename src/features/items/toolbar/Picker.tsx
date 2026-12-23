import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react'
import type { IconType } from 'react-icons'
import { FaChevronDown } from 'react-icons/fa6'
import { useBackClose } from '../../../hooks/useBackClose'
import { PHONE, useMedia } from '../../../hooks/useMedia'
import { Overlay } from '../../../overlay/Overlay'
import '../../../styles/toolbar.css'

export type Option = { id: string; label: string; Icon: IconType; hint?: number }

type Props = {
  title: string
  Icon: IconType
  options: Option[]
  selected: string[]
  /** Várias escolhas, aplicadas no botão. Sem isso, tocar numa opção aplica e fecha. */
  multiple?: boolean
  badge?: number
  dot?: boolean
  /** Botão largo com o nome da escolha (formulários), no lugar do botão de ícone. */
  field?: boolean
  onChange: (selected: string[]) => void
}

const EASE = [0.22, 1, 0.36, 1] as const
const ITEMS = '[role^="menuitem"]'

/** Botão que abre uma lista: popover no desktop, folha que sobe de baixo no celular. */
export function Picker({ title, Icon, options, selected, multiple = false, badge = 0, dot = false, field = false, onChange }: Props) {
  const phone = useMedia(PHONE)
  const reduced = useReducedMotion() ?? false
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(selected)
  const [room, setRoom] = useState(420)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const timer = useRef<number | undefined>(undefined)

  const close = (refocus = true) => {
    window.clearTimeout(timer.current)
    setOpen(false)
    if (refocus && !phone) trigger.current?.focus({ preventScroll: true })
  }

  const show = () => {
    const bottom = trigger.current!.getBoundingClientRect().bottom
    // dentro de um painel a lista para antes do rodapé dele
    const floor = trigger.current!.closest('.ov-body')?.getBoundingClientRect().bottom ?? window.innerHeight
    setRoom(Math.max(260, floor - bottom - 24))
    setDraft(selected)
    setOpen(true)
  }

  // no celular quem cuida do voltar é o Overlay
  useBackClose(open && !phone, () => close())

  useEffect(() => () => window.clearTimeout(timer.current), [])

  useEffect(() => {
    if (!open || phone) return
    const items = list.current?.querySelectorAll<HTMLElement>(ITEMS)
    const current = list.current?.querySelector<HTMLElement>('[data-autofocus]')
    ;(current ?? items?.[0])?.focus({ preventScroll: true })
    // a escolha atual fica à vista, sem rolar a página
    const box = list.current
    if (box && current) box.scrollTop = current.offsetTop - box.offsetTop - (box.clientHeight - current.offsetHeight) / 2
    const outside = (e: PointerEvent) => !root.current?.contains(e.target as Node) && close(false)
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, phone])

  const pick = (id: string) => {
    if (multiple) return setDraft((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]))
    setDraft([id])
    onChange([id])
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => close(), 260) // dá tempo de ver o check se desenhar
  }

  const apply = (value: string[]) => {
    onChange(value)
    close()
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (phone || !open) return
    if (e.key === 'Escape') {
      e.stopPropagation()
      return close()
    }
    const items = Array.from(list.current?.querySelectorAll<HTMLElement>(ITEMS) ?? [])
    const at = items.indexOf(document.activeElement as HTMLElement)
    const to = e.key === 'ArrowDown' ? at + 1 : e.key === 'ArrowUp' ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : null
    if (to === null || items.length === 0) return
    e.preventDefault()
    items[(to + items.length) % items.length].focus()
  }

  // saiu com Tab
  const onBlur = (e: FocusEvent) => {
    if (!phone && open && e.relatedTarget && !root.current?.contains(e.relatedTarget as Node)) close(false)
  }

  const content = (
    <div ref={list} role="menu" aria-label={title} className={`pk-list ${(multiple || field) && options.length > 8 ? 'is-grid' : ''}`}>
      {options.map((o, i) => {
        const checked = draft.includes(o.id)
        return (
          <motion.button
            key={o.id}
            type="button"
            role={multiple ? 'menuitemcheckbox' : 'menuitemradio'}
            aria-checked={checked}
            data-autofocus={o.id === (draft[0] ?? options[0]?.id) ? '' : undefined}
            className="pk-item"
            onClick={() => pick(o.id)}
            initial={reduced ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            whileTap={reduced ? undefined : { scale: 0.97 }}
            transition={{ duration: 0.28, ease: EASE, delay: reduced ? 0 : Math.min(i * 0.025, 0.3) }}
          >
            <span className="pk-ico" aria-hidden="true">
              <o.Icon />
            </span>
            <span className="pk-label">{o.label}</span>
            {o.hint !== undefined && <span className="pk-hint mono">{o.hint}</span>}
            <span className="pk-check" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <motion.path
                  d="M6 12.5l4 4L18 8"
                  initial={false}
                  animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
                  transition={{ duration: reduced ? 0 : 0.25, ease: EASE }}
                />
              </svg>
            </span>
          </motion.button>
        )
      })}
    </div>
  )

  const actions = multiple && (
    <>
      <button type="button" className="btn btn-ghost btn-sm" disabled={draft.length === 0 && selected.length === 0} onClick={() => apply([])}>
        Limpar
      </button>
      <button type="button" className="btn btn-primary btn-sm" onClick={() => apply(draft)}>
        Aplicar{draft.length > 0 && ` (${draft.length})`}
      </button>
    </>
  )

  const chosen = options.find((o) => o.id === selected[0])

  return (
    <div ref={root} className={`pk ${field ? 'is-field' : ''}`} onKeyDown={onKeyDown} onBlur={onBlur}>
      {field ? (
        <button ref={trigger} type="button" className="pk-field" aria-haspopup="dialog" aria-expanded={open} onClick={() => (open ? close() : show())}>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={selected[0]}
              className="pk-value"
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -14 }}
              transition={{ duration: reduced ? 0.1 : 0.3, ease: EASE }}
            >
              <span className="pk-ico" aria-hidden="true">
                <Icon />
              </span>
              <span className="pk-text">
                <small>{title}</small>
                <b>{chosen?.label}</b>
              </span>
            </motion.span>
          </AnimatePresence>
          <FaChevronDown className="pk-chevron" aria-hidden="true" />
        </button>
      ) : (
      <button
        ref={trigger}
        type="button"
        className={`tb-btn ${open || badge > 0 ? 'is-active' : ''}`}
        aria-label={badge > 0 ? `${title}: ${badge} marcadas` : title}
        title={title}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? close() : show())}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={multiple ? '' : selected[0]}
            className="tb-ico"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14, rotate: -35 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -14, rotate: 35 }}
            transition={{ duration: reduced ? 0.1 : 0.3, ease: EASE }}
          >
            <Icon aria-hidden="true" />
          </motion.span>
        </AnimatePresence>
        <AnimatePresence>
          {(badge > 0 || dot) && (
            <motion.span
              className={badge > 0 ? 'tb-badge' : 'tb-dot'}
              aria-hidden="true"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 22 }}
            >
              {badge > 0 && badge}
            </motion.span>
          )}
        </AnimatePresence>
      </button>
      )}

      {phone ? (
        <Overlay open={open} onClose={() => close()} title={title} variant="confirm" footer={actions || undefined}>
          <div className="pk-sheet">{content}</div>
        </Overlay>
      ) : (
        <AnimatePresence>
          {open && (
            <motion.div
              role="dialog"
              aria-label={title}
              tabIndex={-1}
              className={`pk-pop ${multiple && options.length > 8 ? 'is-wide' : ''}`}
              style={{ maxHeight: room }}
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: -6, pointerEvents: 'none' }}
              transition={reduced ? { duration: 0.1 } : { type: 'spring', stiffness: 460, damping: 32 }}
            >
              <p className="pk-title">{title}</p>
              {content}
              {actions && <div className="pk-foot">{actions}</div>}
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  )
}
