import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { FaMagnifyingGlass, FaXmark } from 'react-icons/fa6'

// o foco fica no campo quando se toca nos botões dele
const keepFocus = (e: MouseEvent) => e.preventDefault()

/** Lupa que se abre num campo. Recolhe ao perder o foco, se estiver vazio. */
export function SearchBox({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(value !== '')
  const input = useRef<HTMLInputElement>(null)
  const lens = useRef<HTMLButtonElement>(null)
  const reduced = useReducedMotion() ?? false

  const toggle = () => {
    if (open && !value) {
      setOpen(false)
      input.current?.blur()
      return
    }
    setOpen(true)
    input.current?.focus({ preventScroll: true }) // no mesmo toque, para o teclado do celular abrir
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter') input.current?.blur()
    if (e.key !== 'Escape') return
    e.preventDefault()
    if (value) return onChange('')
    setOpen(false)
    lens.current?.focus()
  }

  return (
    <div className="tb-slot">
      <div className={`tb-search ${open ? 'is-open' : ''}`}>
        <button ref={lens} type="button" className="tb-lens" aria-label="Buscar desejo" title="Buscar" aria-expanded={open} onMouseDown={keepFocus} onClick={toggle}>
          <FaMagnifyingGlass aria-hidden="true" />
        </button>
        <input
          ref={input}
          type="search"
          enterKeyHint="search"
          placeholder="Buscar pelo nome"
          aria-label="Buscar desejo pelo nome"
          tabIndex={open ? 0 : -1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => !value && setOpen(false)}
        />
        <AnimatePresence>
          {value !== '' && (
            <motion.button
              type="button"
              className="tb-clear"
              aria-label="Limpar busca"
              onMouseDown={keepFocus}
              onClick={() => {
                onChange('')
                input.current?.focus()
              }}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.6 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.6 }}
              transition={reduced ? { duration: 0.1 } : { type: 'spring', stiffness: 420, damping: 26 }}
            >
              <FaXmark aria-hidden="true" />
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
