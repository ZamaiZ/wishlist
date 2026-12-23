import { PRIORITIES, type Category, type Priority } from '../../types'
import { isHttpUrl } from '../../lib/imageUpload'
import { Reveal } from '../../motion/Reveal'
import { iconOf } from '../categories/icons'
import { PriceInput } from './PriceInput'

export type Fields = { title: string; description: string; priceCents: number | null; sourceUrl: string; categoryId: string | null; priority: Priority }

/** Campos de um desejo, iguais no cadastro e na edição. */
export function ItemFields({ value, categories, onChange }: { value: Fields; categories: Category[]; onChange: (patch: Partial<Fields>) => void }) {
  const badLink = value.sourceUrl.trim() !== '' && !isHttpUrl(value.sourceUrl.trim())
  // categoria excluída em outro aparelho aparece como "Sem categoria"
  const selected = categories.some((c) => c.id === value.categoryId) ? value.categoryId : null

  return (
    <>
      <Reveal>
        <label className="field" data-field="title">
          <span>Título</span>
          <input type="text" maxLength={200} value={value.title} onChange={(e) => onChange({ title: e.target.value })} placeholder="ex.: Cafeteira italiana" />
        </label>
      </Reveal>
      <Reveal>
        <label className="field" data-field="description">
          <span>Descrição</span>
          <textarea maxLength={2000} value={value.description} onChange={(e) => onChange({ description: e.target.value })} placeholder="Opcional: cor, tamanho, voltagem…" />
          <small className="counter">{value.description.length}/2000</small>
        </label>
      </Reveal>
      <Reveal className="form-row">
        <label className="field" data-field="price">
          <span>Preço</span>
          <PriceInput value={value.priceCents} onChange={(priceCents) => onChange({ priceCents })} />
        </label>
        <label className="field" data-field="link">
          <span>Link de referência</span>
          <input type="url" inputMode="url" maxLength={2000} value={value.sourceUrl} onChange={(e) => onChange({ sourceUrl: e.target.value })} placeholder="https://loja.com/produto" aria-invalid={badLink} />
          {badLink && (
            <small role="alert" className="field-error">
              Informe um link completo, com http:// ou https://
            </small>
          )}
        </label>
      </Reveal>
      <Reveal>
        <fieldset className="pick" data-field="category">
          <legend>Categoria</legend>
          <div className="chips is-wrap">
            <button type="button" className="chip" aria-pressed={selected === null} onClick={() => onChange({ categoryId: null })}>
              Sem categoria
            </button>
            {categories.map((c) => {
              const Icon = iconOf(c.icon)
              return (
                <button key={c.id} type="button" className="chip" aria-pressed={selected === c.id} onClick={() => onChange({ categoryId: c.id })}>
                  <Icon aria-hidden="true" /> {c.name}
                </button>
              )
            })}
          </div>
        </fieldset>
      </Reveal>
      <Reveal>
        <fieldset className="pick">
          <legend>Prioridade</legend>
          <div className="segmented">
            {PRIORITIES.map((p) => (
              <button key={p.id} type="button" aria-pressed={value.priority === p.id} onClick={() => onChange({ priority: p.id })}>
                {p.label}
              </button>
            ))}
          </div>
        </fieldset>
      </Reveal>
    </>
  )
}
