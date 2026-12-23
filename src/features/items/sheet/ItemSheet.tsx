import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { FaCamera, FaCheck, FaCircleExclamation, FaLink, FaPaste, FaPlus, FaSpinner, FaStar, FaTriangleExclamation, FaXmark } from 'react-icons/fa6'
import { MAX_IMAGES, type DraftImage } from '../../../hooks/useDraftItems'
import { PHONE, useMedia } from '../../../hooks/useMedia'
import { ACCEPTED_IMAGE_TYPES, isHttpUrl } from '../../../lib/imageUpload'
import { Reveal } from '../../../motion/Reveal'
import { PRIORITIES, type Category, type Priority } from '../../../types'
import { iconOf } from '../../categories/icons'
import { PriceInput } from '../PriceInput'
import { imagesOf, readClipboardImage, routePaste } from './paste'
import { useLinkPreview } from './useLinkPreview'
import '../../../styles/sheet.css'

export type Fields = { title: string; description: string; priceCents: number | null; sourceUrl: string; categoryId: string | null; priority: Priority }

type Props = {
  /** Identifica o item: a busca pelo link responde para ele, mesmo que a ficha já mostre outro. */
  id: string
  value: Fields
  images: DraftImage[]
  categories: Category[]
  onChange: (patch: Partial<Fields>) => void
  onFiles: (files: File[]) => void
  onUrl: (url: string) => boolean
  onRemove: (imgId: string) => void
  onMain: (imgId: string) => void
  onSubmit?: () => void
  /** Aviso acima dos campos (revisão da importação). */
  top?: ReactNode
  /** Campos com erro, para marcar em vermelho. */
  wrong?: string[]
  autoFocus?: boolean
}

/** A ficha de um desejo: a mesma no cadastro, na edição e na revisão da importação. */
export function ItemSheet({ id, value, images, categories, onChange, onFiles, onUrl, onRemove, onMain, onSubmit, top, wrong = [], autoFocus }: Props) {
  const phone = useMedia(PHONE)
  const root = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const name = useRef<HTMLInputElement>(null)
  const chips = useRef<HTMLDivElement>(null)
  const [over, setOver] = useState(false)
  const [paste, setPaste] = useState<'idle' | 'ok' | 'empty'>('idle')
  const link = value.sourceUrl.trim()
  const badLink = link !== '' && !isHttpUrl(link)
  // categoria excluída em outro aparelho aparece como "Sem categoria"
  const selected = categories.some((c) => c.id === value.categoryId) ? value.categoryId : null
  const full = images.length >= MAX_IMAGES
  const cover = images[0]
  const preview = useLinkPreview(id, { value, images, onChange, onUrl })
  const flash = (f: 'title' | 'price' | 'photos') => (preview.filled.includes(f) ? 'is-filled' : '')

  function pasteStoreLink(url: string) {
    onChange({ sourceUrl: url })
    void preview.read(url)
  }

  // colar e Ctrl+Enter valem em qualquer ponto do painel, também fora dos campos
  const keys = useRef<{ paste: (e: ClipboardEvent) => void; key: (e: KeyboardEvent) => void }>(null!)
  const inPanel = (target: EventTarget | null) => {
    const panel = root.current?.closest('.ov-panel')
    if (!panel) return false
    if (panel.contains(target as Node)) return true
    // sem foco em lugar nenhum: vale para o painel que está por cima
    const all = document.querySelectorAll('.ov-panel')
    return target === document.body && all[all.length - 1] === panel
  }
  keys.current = {
    paste: (e) => {
      if (!inPanel(e.target) || !e.clipboardData) return
      const files = imagesOf(e.clipboardData.files)
      if (files.length) {
        e.preventDefault()
        return onFiles(files)
      }
      const target = e.target as HTMLElement
      const linkField = !!target.closest('[data-field="link"]')
      // nos outros campos o texto cola normalmente
      if (!linkField && target.closest('input, textarea')) return
      const found = routePaste(e.clipboardData.getData('text'))
      if (!found) return
      e.preventDefault()
      if (found.kind === 'image') onUrl(found.url)
      else if (found.kind === 'link') pasteStoreLink(found.url)
      else onChange({ priceCents: found.cents })
    },
    key: (e) => {
      if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || !inPanel(e.target)) return
      e.preventDefault()
      onSubmit?.()
    },
  }
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => keys.current.paste(e)
    const onKey = (e: KeyboardEvent) => keys.current.key(e)
    document.addEventListener('paste', onPaste)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('paste', onPaste)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  // no celular o teclado cobriria a ficha logo de cara
  useEffect(() => {
    if (!autoFocus || window.matchMedia(PHONE).matches) return
    // na abertura quem foca é o diálogo (pelo `data-autofocus`), que guarda para onde devolver o foco depois
    if (name.current?.closest('.ov-panel')?.contains(document.activeElement)) name.current.focus({ preventScroll: true })
  }, [autoFocus])

  // nas duas linhas roláveis do celular, a categoria escolhida fica à vista
  useEffect(() => {
    const box = chips.current
    const on = box?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (box && on) box.scrollLeft = Math.max(0, on.offsetLeft - box.clientWidth / 2 + on.clientWidth / 2)
  }, [])

  useEffect(() => {
    if (paste === 'idle') return
    const t = window.setTimeout(() => setPaste('idle'), paste === 'ok' ? 900 : 2600)
    return () => window.clearTimeout(t)
  }, [paste])

  const carries = (e: DragEvent) => e.dataTransfer.types.includes('Files') || e.dataTransfer.types.includes('text/uri-list')
  function onDrop(e: DragEvent) {
    if (!carries(e)) return
    e.preventDefault()
    setOver(false)
    const files = imagesOf(e.dataTransfer.files)
    if (files.length) return onFiles(files)
    // imagem arrastada de outra página do navegador: chega como link
    const uri = e.dataTransfer.getData('text/uri-list').split('\n')[0]?.trim()
    if (uri) onUrl(uri)
  }

  return (
    <div
      ref={root}
      className={`sh ${over ? 'is-over' : ''} ${wrong.map((f) => `err-${f}`).join(' ')}`}
      onDragOver={(e) => {
        if (!carries(e)) return
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOver(false)}
      onDrop={onDrop}
    >
      {top}

      <Reveal className="sh-head">
        <div className={`sh-cover ${flash('photos')}`} data-field="photos">
          <button
            key={cover?.id ?? 'empty'}
            type="button"
            className={`sh-cover-btn ${cover ? `has-image is-${cover.status}` : ''}`}
            aria-label={cover ? 'Adicionar mais fotos' : 'Adicionar foto'}
            title={cover ? 'Adicionar mais fotos' : 'Adicionar foto'}
            disabled={full}
            onClick={() => file.current?.click()}
          >
            {cover ? <img src={cover.preview} alt="" referrerPolicy="no-referrer" /> : <FaCamera aria-hidden="true" />}
            {cover?.status === 'uploading' && (
              <span className="sh-cover-state" role="status" aria-label="Enviando imagem">
                <FaSpinner className="spin" aria-hidden="true" />
              </span>
            )}
            {cover?.status === 'error' && (
              <span className="sh-cover-state is-error">
                <FaCircleExclamation aria-hidden="true" />
              </span>
            )}
          </button>
          {cover && !full && (
            <span className="sh-cover-plus" aria-hidden="true">
              <FaPlus />
            </span>
          )}
          {cover && (
            <button type="button" className="sh-x" aria-label="Remover a foto principal" onClick={() => onRemove(cover.id)}>
              <FaXmark aria-hidden="true" />
            </button>
          )}
          <input
            ref={file}
            type="file"
            hidden
            multiple
            accept={ACCEPTED_IMAGE_TYPES.join(',')}
            onChange={(e) => {
              onFiles(imagesOf(e.target.files))
              e.target.value = ''
            }}
          />
        </div>

        <div className={`sh-main ${preview.state === 'busy' ? 'is-busy' : ''}`}>
          <div className={`sh-title ${flash('title')}`} data-field="title">
            <input
              ref={name}
              type="text"
              maxLength={200}
              aria-label="Título"
              placeholder="O que você quer?"
              value={value.title}
              data-autofocus={autoFocus && !phone ? true : undefined}
              onChange={(e) => onChange({ title: e.target.value })}
            />
          </div>
          <label className={`sh-price ${flash('price')}`} data-field="price">
            <span className="sr-only">Preço</span>
            <PriceInput value={value.priceCents} onChange={(priceCents) => onChange({ priceCents })} />
          </label>
        </div>
      </Reveal>

      {images.length > 1 && (
        <ul className="sh-strip" aria-label="Fotos">
          {images.map((img, i) => (
            <li key={img.id} className={`is-${img.status} ${i === 0 ? 'is-main' : ''}`}>
              <button type="button" className="sh-strip-img" aria-label={i === 0 ? `Foto ${i + 1}, principal` : `Tornar a foto ${i + 1} principal`} title={img.error ?? (i === 0 ? 'Principal' : 'Tornar principal')} onClick={() => onMain(img.id)}>
                <img src={img.preview} alt="" referrerPolicy="no-referrer" loading="lazy" />
                {img.status === 'uploading' && <FaSpinner className="spin" aria-hidden="true" />}
                {img.status === 'error' && <FaCircleExclamation aria-hidden="true" />}
                {i === 0 && img.status === 'ok' && <FaStar className="sh-star" aria-hidden="true" />}
              </button>
              <button type="button" className="sh-x" aria-label={`Remover foto ${i + 1}`} onClick={() => onRemove(img.id)}>
                <FaXmark aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {images.some((i) => i.status === 'error') && (
        <ul className="img-errors" role="alert">
          {images.filter((i) => i.status === 'error').map((i) => (
            <li key={i.id}>{i.error}</li>
          ))}
        </ul>
      )}

      <Reveal className="sh-linkrow">
        <label className="sh-link" data-field="link">
          <FaLink aria-hidden="true" />
          <input
            type="url"
            inputMode="url"
            maxLength={2000}
            aria-label="Link da loja"
            aria-invalid={badLink}
            placeholder="Cole o link da loja"
            value={value.sourceUrl}
            onChange={(e) => onChange({ sourceUrl: e.target.value })}
          />
        </label>
        <button
          type="button"
          className={`sh-paste is-${paste}`}
          aria-label="Colar imagem da área de transferência"
          title="Colar imagem (ou arraste para a ficha)"
          disabled={full}
          onClick={() => void readClipboardImage(onFiles, onUrl).then((ok) => setPaste(ok ? 'ok' : 'empty'))}
        >
          {paste === 'ok' ? <FaCheck aria-hidden="true" /> : paste === 'empty' ? <FaTriangleExclamation aria-hidden="true" /> : <FaPaste aria-hidden="true" />}
        </button>
      </Reveal>
      <p className="sh-status" role="status">
        {badLink
          ? 'Informe um link completo, com http:// ou https://'
          : paste === 'empty'
            ? 'Nada para colar. Copie uma imagem antes, ou use Ctrl+V.'
            : preview.state === 'busy'
              ? 'Lendo a página da loja…'
              : preview.state === 'blocked'
                ? 'A loja não deixou ler. Preencha à mão.'
                : ''}
      </p>

      <Reveal>
        <fieldset className="sh-set" data-field="category">
          <legend className="sr-only">Categoria</legend>
          <div ref={chips} className="sh-chips">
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
        <fieldset className="sh-set">
          <legend className="sr-only">Prioridade</legend>
          <div className="segmented sh-priority">
            {PRIORITIES.map((p) => (
              <button key={p.id} type="button" aria-pressed={value.priority === p.id} onClick={() => onChange({ priority: p.id })}>
                {p.label}
              </button>
            ))}
          </div>
        </fieldset>
      </Reveal>

      <Reveal className="sh-note" data-field="description">
        <textarea rows={1} maxLength={2000} aria-label="Nota" placeholder="Nota: cor, tamanho, voltagem…" value={value.description} onChange={(e) => onChange({ description: e.target.value })} />
        {value.description.length > 1800 && <small>{value.description.length}/2000</small>}
      </Reveal>
    </div>
  )
}
