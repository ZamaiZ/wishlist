import { useRef, useState, type DragEvent } from 'react'
import { FaBookOpen, FaCheck, FaCloudArrowUp, FaCopy, FaDownload, FaFileLines, FaImage, FaPaste, FaXmark } from 'react-icons/fa6'
import { MAX_IMPORT_BYTES, MAX_IMPORT_ITEMS } from '../../../lib/wishlistMarkdown'
import { Reveal } from '../../../motion/Reveal'
import type { Category } from '../../../types'
import { iconOf } from '../../categories/icons'

export type Source = { mode: 'file' | 'paste'; fileName: string; fileText: string; pasted: string; photos: File[] }
export const EMPTY_SOURCE: Source = { mode: 'file', fileName: '', fileText: '', pasted: '', photos: [] }
export const sourceText = (s: Source) => (s.mode === 'paste' ? s.pasted : s.fileText)

type Props = {
  value: Source
  categories: Category[]
  error: string | null
  onChange: (next: (s: Source) => Source) => void
  onError: (message: string | null) => void
  onTemplate: () => void
  onGuide: () => void
}

export function SourceStep({ value, categories, error, onChange, onError, onTemplate, onGuide }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)

  /** .md/.txt vira o texto; imagens se juntam às fotos (mesmo nome substitui). */
  async function take(list: FileList | File[]) {
    const files = Array.from(list)
    const doc = files.find((f) => /\.(md|markdown|txt)$/i.test(f.name))
    const photos = files.filter((f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(f.name))
    const ignored = files.filter((f) => f !== doc && !photos.includes(f))
    onError(ignored.length ? `Ignorado: ${ignored.map((f) => f.name).join(', ')}. Envie um .md e fotos JPG, PNG ou WebP.` : null)

    if (photos.length) {
      onChange((s) => {
        const names = new Set(photos.map((f) => f.name.toLowerCase()))
        return { ...s, photos: [...s.photos.filter((f) => !names.has(f.name.toLowerCase())), ...photos] }
      })
    }
    if (!doc) return
    if (doc.size > MAX_IMPORT_BYTES) return onError('O arquivo passa de 1 MB. Divida em arquivos menores.')
    try {
      const text = await doc.text()
      onChange((s) => ({ ...s, mode: 'file', fileName: doc.name, fileText: text }))
    } catch {
      onError('Não consegui ler o arquivo. Tente escolher de novo.')
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    setOver(false)
    void take(e.dataTransfer.files)
  }

  async function copy(name: string) {
    try {
      await navigator.clipboard.writeText(name)
      setCopied(name)
      window.setTimeout(() => setCopied((c) => (c === name ? null : c)), 1400)
    } catch {
      /* sem permissão: o nome continua visível para digitar */
    }
  }

  return (
    <div className="imp-source">
      <div className="imp-source-main">
        {error && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}
        <Reveal className="segmented">
          <button type="button" aria-pressed={value.mode === 'file'} onClick={() => onChange((s) => ({ ...s, mode: 'file' }))}>
            <FaFileLines aria-hidden="true" /> Enviar arquivo
          </button>
          <button type="button" aria-pressed={value.mode === 'paste'} onClick={() => onChange((s) => ({ ...s, mode: 'paste' }))}>
            <FaPaste aria-hidden="true" /> Colar texto
          </button>
        </Reveal>

        {value.mode === 'paste' && (
          <label className="field">
            <span>Texto em Markdown</span>
            <textarea
              className="imp-paste"
              spellCheck={false}
              value={value.pasted}
              onChange={(e) => onChange((s) => ({ ...s, pasted: e.target.value }))}
              placeholder={'## Cafeteira italiana\n- **Preço:** R$ 129,90'}
            />
          </label>
        )}

        <Reveal>
          <div
            className={`dropzone imp-drop ${over ? 'is-over' : ''}`}
            onDrop={onDrop}
            onDragOver={(e) => {
              e.preventDefault()
              setOver(true)
            }}
            onDragLeave={() => setOver(false)}
          >
            <span className="drop-icon">
              <FaCloudArrowUp aria-hidden="true" />
            </span>
            <p>
              <b>{value.mode === 'file' ? 'Solte o .md e as fotos aqui' : 'Solte as fotos citadas no texto'}</b>
            </p>
            <p className="field-hint">
              Até {MAX_IMPORT_ITEMS} itens por arquivo. Fotos por link são baixadas sozinhas.
            </p>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => input.current?.click()}>
              Escolher arquivos
            </button>
            <input
              ref={input}
              type="file"
              hidden
              multiple
              accept=".md,.markdown,.txt,text/markdown,text/plain,image/jpeg,image/png,image/webp"
              onChange={(e) => {
                void take(e.target.files ?? [])
                e.target.value = ''
              }}
            />
          </div>
        </Reveal>

        {(value.fileName && value.mode === 'file') || value.photos.length ? (
          <ul className="imp-files" aria-label="Arquivos escolhidos">
            {value.mode === 'file' && value.fileName && (
              <li className="is-doc">
                <FaFileLines aria-hidden="true" />
                <span>{value.fileName}</span>
                <button type="button" aria-label={`Remover ${value.fileName}`} onClick={() => onChange((s) => ({ ...s, fileName: '', fileText: '' }))}>
                  <FaXmark aria-hidden="true" />
                </button>
              </li>
            )}
            {value.photos.map((f) => (
              <li key={f.name}>
                <FaImage aria-hidden="true" />
                <span>{f.name}</span>
                <button type="button" aria-label={`Remover ${f.name}`} onClick={() => onChange((s) => ({ ...s, photos: s.photos.filter((x) => x !== f) }))}>
                  <FaXmark aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <Reveal as="aside" className="imp-help">
        <h3>Primeira vez?</h3>
        <p className="muted">Baixe o modelo já com as suas categorias, ou veja o passo a passo animado.</p>
        <button type="button" className="btn btn-primary btn-block" onClick={onGuide}>
          <FaBookOpen aria-hidden="true" /> Como preencher
        </button>
        <button type="button" className="btn btn-ghost btn-block" onClick={onTemplate}>
          <FaDownload aria-hidden="true" /> Baixar modelo
        </button>

        <h4>Suas categorias</h4>
        {categories.length ? (
          <>
            <div className="chips is-wrap">
              {categories.map((c) => {
                const Icon = copied === c.name ? FaCheck : iconOf(c.icon)
                return (
                  <button key={c.id} type="button" className="chip" title="Copiar nome" onClick={() => void copy(c.name)}>
                    <Icon aria-hidden="true" /> {c.name} <FaCopy aria-hidden="true" className="imp-copy" />
                  </button>
                )
              })}
            </div>
            <p className="field-hint" aria-live="polite">
              {copied ? `“${copied}” copiado.` : 'Toque para copiar. A importação não cria categorias.'}
            </p>
          </>
        ) : (
          <p className="field-hint">Nenhuma ainda. Os itens entram como “Sem categoria”.</p>
        )}
      </Reveal>
    </div>
  )
}
