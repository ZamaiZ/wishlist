/** "1.299,90" | "1299.90" | "R$ 1.299" | "59,9" -> centavos. Sem preço válido (ou zero) -> null. */
export function parsePriceToCents(raw: string | number | null | undefined): number | null {
  if (raw == null) return null
  const s = String(raw).replace(/[^\d.,]/g, '')
  if (!/\d/.test(s)) return null

  const lastDot = s.lastIndexOf('.')
  const lastComma = s.lastIndexOf(',')
  let intPart = s
  let decPart = ''
  const decimalAt = (i: number) => {
    intPart = s.slice(0, i)
    decPart = s.slice(i + 1)
  }
  if (lastDot >= 0 && lastComma >= 0) {
    decimalAt(Math.max(lastDot, lastComma))
  } else {
    const sep = lastComma >= 0 ? ',' : lastDot >= 0 ? '.' : ''
    if (sep) {
      const idx = s.lastIndexOf(sep)
      const after = s.length - idx - 1
      const occurrences = s.split(sep).length - 1
      // 1 ou 2 dígitos após o separador único = decimal; 3 dígitos ou vários separadores = milhar.
      if (occurrences === 1 && (after === 1 || after === 2)) decimalAt(idx)
    }
  }
  const whole = intPart.replace(/\D/g, '') || '0'
  const cents = (decPart.replace(/\D/g, '') + '00').slice(0, 2)
  const total = Number(whole) * 100 + Number(cents)
  return Number.isSafeInteger(total) && total > 0 ? total : null
}

/** Máximo de dígitos digitáveis: 9 dígitos = R$ 9.999.999,99, abaixo do limite do `integer` do banco. */
const MAX_PRICE_DIGITS = 9

/** "1234" -> "12,34"; "123492" -> "1.234,92". Preço em centavos, com milhar. */
export function formatCentsMask(cents: number | null): string {
  if (cents == null || cents <= 0) return ''
  const s = String(cents).padStart(3, '0')
  const reais = s.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${reais},${s.slice(-2)}`
}

/**
 * Máscara de preço em BRL: só dígitos, cada dígito entra pela direita (1 -> 0,01; 123492 -> 1.234,92).
 * Devolve os centavos inteiros (o que vai para o banco) e o texto mascarado do campo.
 */
export function maskCentsInput(raw: string): { cents: number | null; text: string } {
  const digits = raw.replace(/\D/g, '').replace(/^0+/, '').slice(0, MAX_PRICE_DIGITS)
  if (!digits) return { cents: null, text: '' }
  const cents = Number(digits)
  return { cents, text: formatCentsMask(cents) }
}
