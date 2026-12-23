import { formatCentsMask } from './price'

/** Teto do campo de preço: R$ 9.999.999,99. */
const MAX_CENTS = 999_999_999

export type ImportPrice = { cents: number | null; error?: string; warning?: string }

const brl = (cents: number) => `R$ ${formatCentsMask(cents)}`
const grouped = (s: string, sep: ',' | '.') => new RegExp(`^\\d{1,3}(\\${sep}\\d{3})+$`).test(s)

/**
 * Preço escrito num arquivo de importação. Diferente de `parsePriceToCents`:
 * número sem separador é centavos ("2999" = 29,99), a não ser que venha com R$ ("R$ 150" = 150,00);
 * casas a mais arredondam. Contas sobre o texto, sem ponto flutuante.
 */
export function parseImportPrice(raw: string): ImportPrice {
  const text = raw.replace(/[\s*`]/g, '')
  if (!text || /^[—–-]$/.test(text)) return { cents: null }

  const symbol = /^R\$/i.test(text)
  const value = text.replace(/^R\$/i, '')
  const invalid: ImportPrice = { cents: null, error: `“${raw.trim()}” não é um preço. Escreva como R$ 29,99.` }
  if (!/^\d+([.,]\d+)*$/.test(value)) return invalid

  let whole = value
  let decimals = ''
  let warning: string | undefined
  const comma = value.lastIndexOf(',')
  const dot = value.lastIndexOf('.')
  const splitAt = (i: number) => {
    whole = value.slice(0, i)
    decimals = value.slice(i + 1)
  }

  if (comma >= 0 && dot >= 0) {
    // os dois sinais: o último é o decimal, o outro separa milhar
    const decimal = comma > dot ? ',' : '.'
    const thousand = decimal === ',' ? '.' : ','
    splitAt(Math.max(comma, dot))
    if (whole.includes(decimal) || !grouped(whole, thousand)) return invalid
  } else if (comma >= 0) {
    if (value.indexOf(',') !== comma) return invalid
    splitAt(comma)
  } else if (dot >= 0) {
    if (value.indexOf('.') !== dot) {
      if (!grouped(value, '.')) return invalid
    } else if (!(grouped(value, '.') && !value.startsWith('0'))) {
      splitAt(dot)
    }
  }

  const digits = whole.replace(/\D/g, '')
  let cents: number
  if (comma < 0 && dot < 0 && !symbol) {
    cents = Number(digits)
    if (digits.length <= 3 && cents > 0) {
      warning = `“${value}” virou ${brl(cents)}. Se quis ${brl(cents * 100)}, escreva “R$ ${value}”.`
    }
  } else {
    const up = decimals.length > 2 && decimals[2] >= '5' ? 1 : 0
    cents = Number(digits) * 100 + Number(decimals.slice(0, 2).padEnd(2, '0')) + up
    if (/[1-9]/.test(decimals.slice(2))) warning = `“${raw.trim()}” foi arredondado para ${brl(cents)}.`
  }

  if (cents === 0) return { cents: null, error: 'Preço zerado. Deixe em branco se ainda não souber.' }
  if (cents > MAX_CENTS) return { cents: null, error: `“${raw.trim()}” passa do máximo, ${brl(MAX_CENTS)}.` }
  return warning ? { cents, warning } : { cents }
}
