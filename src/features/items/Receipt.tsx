import { useState } from 'react'
import { FaChevronDown } from 'react-icons/fa6'
import { PHONE, useMedia } from '../../hooks/useMedia'
import { formatBRL } from '../../lib/format'
import type { ReceiptData } from '../../lib/wishlist'
import { Reveal } from '../../motion/Reveal'
import { useCountUp } from '../../motion/useCountUp'

/** Recibo com os totais. `collapsible`: no celular vira uma faixa que abre ao toque. */
export function Receipt({ data, collapsible = false }: { data: ReceiptData; collapsible?: boolean }) {
  const phone = useMedia(PHONE)
  const [open, setOpen] = useState(false)
  const pending = useCountUp(data.pendingCents)
  const bought = useCountUp(data.boughtCents)
  const folded = collapsible && phone && !open
  const percent = Math.round(data.progress * 100)

  return (
    <Reveal as="section" className="receipt-wrap" aria-label="Resumo">
      <div className={`receipt ${folded ? 'is-folded' : ''}`}>
        {collapsible && phone ? (
          <button type="button" className="receipt-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <span>A comprar</span>
            <b>{formatBRL(pending)}</b>
            <FaChevronDown aria-hidden="true" />
          </button>
        ) : (
          <Reveal as="h2">Resumo</Reveal>
        )}
        {!folded && (
          <>
            {data.lines.map((line) => (
              <Reveal key={line.id ?? 'none'} className="receipt-line" y={8}>
                <span>{line.name}</span>
                <span>{formatBRL(line.cents)}</span>
              </Reveal>
            ))}
            <Reveal className="receipt-line is-sum" y={8}>
              <span>A comprar · {data.pendingCount}</span>
              <b>{formatBRL(pending)}</b>
            </Reveal>
            <Reveal className="receipt-line" y={8}>
              <span>Comprado · {data.boughtCount}</span>
              <span>{formatBRL(bought)}</span>
            </Reveal>
            <Reveal className="meter" y={8}>
              <i style={{ width: `${percent}%` }} />
              <span className="sr-only">{percent}% do valor já comprado</span>
            </Reveal>
          </>
        )}
      </div>
    </Reveal>
  )
}
