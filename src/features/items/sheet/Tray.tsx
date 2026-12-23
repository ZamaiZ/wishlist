import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useId, useRef } from 'react'
import { FaCheck, FaExclamation, FaImage, FaMinus, FaPlus, FaSpinner, FaTriangleExclamation } from 'react-icons/fa6'
import '../../../styles/sheet.css'

export type TrayStatus = 'ready' | 'warning' | 'error' | 'uploading' | 'skipped' | 'empty'
export type TrayItem = { id: string; label: string; cover?: string; status: TrayStatus }

const LABEL: Record<TrayStatus, string> = { ready: 'Pronto', warning: 'Conferir', error: 'Com erro', uploading: 'Enviando', skipped: 'Ignorado', empty: 'Em branco' }
const ICON = { ready: FaCheck, warning: FaTriangleExclamation, error: FaExclamation, uploading: FaSpinner, skipped: FaMinus, empty: null }

/** Bandeja de itens: cada um é uma foto com anel e ícone do seu estado. */
export function Tray({ items, selected, onSelect, onAdd }: { items: TrayItem[]; selected: string; onSelect: (id: string) => void; onAdd?: () => void }) {
  const reduced = useReducedMotion() ?? false
  const mark = useId()
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    box.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduced ? 'auto' : 'smooth' })
  }, [selected, reduced])

  return (
    <div ref={box} className="tray" role="group" aria-label="Itens">
      {items.map((item) => {
        const Icon = ICON[item.status]
        return (
          <button
            key={item.id}
            type="button"
            className={`tray-item is-${item.status}`}
            aria-pressed={item.id === selected}
            aria-label={`${item.label}: ${LABEL[item.status]}`}
            title={`${item.label}: ${LABEL[item.status]}`}
            onClick={() => onSelect(item.id)}
          >
            {item.id === selected && <motion.span layoutId={mark} className="tray-mark" transition={{ type: 'spring', duration: reduced ? 0 : 0.4, bounce: 0.2 }} />}
            <span className="tray-photo">{item.cover ? <img src={item.cover} alt="" referrerPolicy="no-referrer" loading="lazy" /> : <FaImage aria-hidden="true" />}</span>
            {Icon && (
              <motion.span key={item.status} className="tray-badge" initial={reduced ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 18 }}>
                <Icon aria-hidden="true" className={item.status === 'uploading' ? 'spin' : undefined} />
              </motion.span>
            )}
          </button>
        )
      })}
      {onAdd && (
        <button type="button" className="tray-add" aria-label="Adicionar outro" title="Adicionar outro" onClick={onAdd}>
          <FaPlus aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
