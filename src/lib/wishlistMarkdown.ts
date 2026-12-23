import { PRIORITIES, type Category, type Item } from '../types'
import { formatCentsMask } from './price'
import { plain } from './wishlist'

export const MAX_IMPORT_BYTES = 1_048_576
export const MAX_IMPORT_ITEMS = 200

export type FieldKey = 'price' | 'category' | 'priority' | 'link' | 'description' | 'photos' | 'boughtAt'

/** Item como está escrito no arquivo; a validação fica em `importDraft`. */
export type ParsedItem = {
  line: number
  title: string
  price: string
  category: string
  priority: string
  link: string
  description: string
  boughtAt: string
  photos: string[]
  /** Linha de cada campo, para apontar onde está o problema. */
  lines: Partial<Record<FieldKey, number>>
  notes: { line: number; message: string }[]
}

export type Parsed = { items: ParsedItem[]; error?: string }

const ALIASES: Record<string, FieldKey> = {
  preco: 'price', valor: 'price',
  categoria: 'category',
  prioridade: 'priority',
  link: 'link', url: 'link', 'link de referencia': 'link',
  descricao: 'description',
  foto: 'photos', fotos: 'photos', imagem: 'photos', imagens: 'photos',
  'comprado em': 'boughtAt',
}

const isBlankValue = (v: string) => !v || /^[—–-]$/.test(v) || /^sem (foto|imagem|pre[cç]o|link)/i.test(v)
const unbold = (v: string) => v.replace(/\*\*/g, '').trim()

function matchField(body: string): { key: FieldKey | null; label: string; value: string } | null {
  const bold = /^\*\*(.+?)\s*:\s*\*\*\s*(.*)$/.exec(body) ?? /^\*\*(.+?)\*\*\s*:\s*(.*)$/.exec(body)
  if (bold) return { key: ALIASES[plain(bold[1].trim())] ?? null, label: bold[1], value: bold[2].trim() }
  const loose = /^([^:]{2,30}):\s*(.*)$/.exec(body)
  const key = loose ? ALIASES[plain(loose[1].trim())] : undefined
  return loose && key ? { key, label: loose[1], value: loose[2].trim() } : null
}

function addPhotos(item: ParsedItem, value: string) {
  if (isBlankValue(value)) return
  const linked = [...value.matchAll(/!?\[[^\]]*\]\(\s*<?([^)>]+?)>?\s*\)/g)].map((m) => m[1])
  const tokens = linked.length ? linked : value.split(/\s*;\s*|,\s+|,(?=https?:\/\/)|\s+(?=https?:\/\/)/)
  for (const token of tokens) {
    const ref = token.trim().replace(/^[<"'`]+|[>"'`,]+$/g, '')
    if (!isBlankValue(ref)) item.photos.push(ref)
  }
}

export function parseWishlist(source: string): Parsed {
  if (new TextEncoder().encode(source).byteLength > MAX_IMPORT_BYTES) return { items: [], error: 'O texto passa de 1 MB. Divida em arquivos menores.' }

  const lines = source.replace(/^\uFEFF/, '').replace(/\u00a0/g, ' ').normalize('NFC').split(/\r\n?|\n/)
  const items: ParsedItem[] = []
  let item: ParsedItem | null = null
  let field: FieldKey | null = null
  let blanks = 0

  const append = (target: ParsedItem, text: string) => {
    target.description = target.description ? `${target.description}${'\n'.repeat(blanks + 1)}${text}` : text
    blanks = 0
  }

  for (const [index, raw] of lines.entries()) {
    const line = index + 1
    // recuo depois de "Descrição" é texto puro, mesmo começando com #, > ou -
    if (item && field === 'description' && /^( {2}|\t)/.test(raw) && raw.trim()) {
      append(item, raw.replace(/^( {2}|\t)/, '').trimEnd())
      continue
    }

    const text = raw.trim()
    if (!text) {
      if (field === 'description' && item?.description) blanks += 1
      continue
    }

    const heading = /^(#{1,6})\s*(.*)$/.exec(text)
    if (heading) {
      field = null
      blanks = 0
      if (heading[1].length === 1) {
        item = null
        continue
      }
      if (items.length >= MAX_IMPORT_ITEMS) return { items: [], error: `O arquivo passa de ${MAX_IMPORT_ITEMS} itens. Divida em partes.` }
      item = { line, title: unbold(heading[2]), price: '', category: '', priority: '', link: '', description: '', boughtAt: '', photos: [], lines: {}, notes: [] }
      items.push(item)
      continue
    }

    // citações são instruções; divisórias e cercas de código não dizem nada
    if (text.startsWith('>') || /^([-*_])\1{2,}$/.test(text) || /^(```|~~~)/.test(text)) continue
    if (!item) continue

    const bullet = /^[-*+]\s+(.*)$/.exec(text)
    const body = bullet ? bullet[1].trim() : text
    const match = matchField(body)

    if (!match) {
      if (field === 'photos') addPhotos(item, body)
      else if (field === 'description') append(item, body)
      else if (!bullet && !item.description) {
        field = 'description'
        item.lines.description = line
        append(item, body)
      } else item.notes.push({ line, message: `Linha não reconhecida: “${body}”.` })
      continue
    }

    field = match.key
    blanks = 0
    if (!match.key) {
      item.notes.push({ line, message: `Campo não reconhecido: “${match.label}”.` })
      continue
    }
    item.lines[match.key] = line
    if (match.key === 'photos') addPhotos(item, match.value)
    else if (match.key === 'description') {
      if (!isBlankValue(match.value)) append(item, match.value)
    } else item[match.key] = isBlankValue(match.value) ? '' : unbold(match.value)
  }

  if (!items.length) return { items, error: 'Nenhum item encontrado. Cada item começa com “## Nome do item”.' }
  return { items }
}

const date = (iso: string) => new Date(iso).toLocaleDateString('pt-BR')

function itemBlock(item: Item, categories: Category[]): string {
  const category = categories.find((c) => c.id === item.category_id)
  const [first, ...rest] = (item.description ?? '').split('\n')
  return [
    `## ${item.title}`,
    item.price_cents ? `- **Preço:** R$ ${formatCentsMask(item.price_cents)}` : null,
    category ? `- **Categoria:** ${category.name}` : null,
    `- **Prioridade:** ${PRIORITIES.find((p) => p.id === item.priority)!.label}`,
    item.source_url ? `- **Link:** ${item.source_url}` : null,
    item.purchased_at ? `- **Comprado em:** ${date(item.purchased_at)}` : null,
    item.description ? `- **Descrição:** ${first}` : null,
    ...rest.map((l) => (l.trim() ? `  ${l}` : '')),
    item.images.length ? `- **Foto:** ${item.images.join(', ')}` : null,
  ]
    .filter((l) => l !== null)
    .join('\n')
}

const categoryLines = (categories: Category[]) =>
  categories.length
    ? ['> Categorias disponíveis (escreva igualzinho; a importação não cria categorias):', ...categories.map((c) => `> - ${c.name}`)]
    : ['> Você ainda não tem categorias. Crie no app, na aba Categorias, ou deixe os itens sem categoria.']

export function exportMarkdown(items: Item[], categories: Category[]): string {
  return ['# Wishlist', '', ...categoryLines(categories), '', items.map((i) => itemBlock(i, categories)).join('\n\n'), ''].join('\n')
}

export function buildTemplate(categories: Category[]): string {
  const name = categories[0]?.name ?? 'Sem categoria'
  return `# Modelo de importação

> Linhas que começam com ">" são instruções e o app ignora.
> Cada item começa com "##" seguido do nome. Só o nome é obrigatório.
> Itens com "(exemplo)" no nome vêm desmarcados. Apague-os e escreva os seus.
>
> PREÇO      R$ 29,99 · 29,99 · 29.99 · 2999 (tudo vale R$ 29,99)
>            "R$ 150" vale R$ 150,00, mas "150" sozinho vale R$ 1,50.
> FOTO       nome do arquivo (selecione as fotos junto na importação) ou link.
>            JPG, PNG ou WebP, até 8 por item, separadas por vírgula.
> PRIORIDADE Baixa, Média ou Alta.
> DESCRIÇÃO  para mais de uma linha, comece as próximas com dois espaços.

${categoryLines(categories).join('\n')}

## Cafeteira italiana (exemplo)

- **Preço:** R$ 129,90
- **Categoria:** ${name}
- **Prioridade:** Alta
- **Link:** https://loja.com/cafeteira
- **Descrição:** 6 xícaras, inox.
  Funciona em fogão de indução.
- **Foto:** cafeteira.jpg

## Fone sem fio (exemplo)

- **Preço:** 29999
- **Prioridade:** Baixa
- **Foto:** fone-frente.jpg, fone-caixa.jpg
`
}

export function downloadText(fileName: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/markdown;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  // o navegador ainda lê o blob depois do clique
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
