import { formatCentsMask, maskCentsInput, parsePriceToCents } from '../../lib/price'

type Props = { value: number | null; onChange: (cents: number | null) => void; id?: string; 'aria-describedby'?: string }

/** Campo de preço em BRL: só números, máscara 1.234,92, valor em centavos inteiros. */
export function PriceInput({ value, onChange, id, ...rest }: Props) {
  return (
    <span className="price-input">
      <span className="price-prefix" aria-hidden="true">
        R$
      </span>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="0,00"
        value={formatCentsMask(value)}
        onChange={(e) => onChange(maskCentsInput(e.target.value).cents)}
        // texto colado ("R$ 1.234,92", "59,9") é lido como preço, não como dígitos soltos
        onPaste={(e) => {
          const cents = parsePriceToCents(e.clipboardData.getData('text'))
          if (cents == null) return
          e.preventDefault()
          onChange(maskCentsInput(String(cents)).cents)
        }}
        onFocus={(e) => {
          const el = e.currentTarget
          requestAnimationFrame(() => el.setSelectionRange(el.value.length, el.value.length))
        }}
        {...rest}
      />
    </span>
  )
}
