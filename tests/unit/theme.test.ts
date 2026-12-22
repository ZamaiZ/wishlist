import { describe, expect, it } from 'vitest'
import { resolveTheme } from '../../src/theme/useTheme'

describe('resolveTheme', () => {
  it('usa a escolha salva', () => expect(resolveTheme('dark', false)).toBe('dark'))
  it('sem escolha, segue o sistema', () => expect(resolveTheme(null, true)).toBe('dark'))
  it('ignora valor inválido', () => expect(resolveTheme('azul', false)).toBe('light'))
})
