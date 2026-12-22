import { useCallback, useRef, useState, type ClipboardEvent, type DragEvent, type PointerEvent } from 'react'
import { FaArrowUp, FaCircleExclamation, FaImage, FaLink, FaSpinner, FaStar, FaXmark } from 'react-icons/fa6'
import { ACCEPTED_IMAGE_TYPES, isHttpUrl } from '../../lib/imageUpload'
import { MAX_IMAGES, type DraftImage } from '../../hooks/useDraftItems'
import { PasteMenu } from './PasteMenu'

type Props = {
  images: DraftImage[]
  onFiles: (files: File[]) => void
  onUrl: (url: string) => boolean
  onRemove: (imgId: string) => void
  onMain: (imgId: string) => void
}

const imagesOf = (files: FileList | File[] | null | undefined) => Array.from(files ?? []).filter((f) => f.type.startsWith('image/'))

/** Zona de imagens: cola (Ctrl+V), arrasta, escolhe arquivo ou informa o link. Mostra miniaturas com estado. */
export function ImageField({ images, onFiles, onUrl, onRemove, onMain }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const [link, setLink] = useState('')
  const [linkError, setLinkError] = useState<string | null>(null)
  const full = images.length >= MAX_IMAGES
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const press = useRef<{ id: number; x: number; y: number; timer: number } | null>(null)
  const closeMenu = useCallback(() => setMenu(null), [])
  const [pressing, setPressing] = useState(false)

  // toque longo no celular: abre o menu "Colar imagem" junto ao dedo (o toque curto segue normal)
  function cancelPress() {
    if (press.current) window.clearTimeout(press.current.timer)
    press.current = null
    setPressing(false)
  }
  function onPressStart(e: PointerEvent) {
    if (e.pointerType !== 'touch' || full || (e.target as HTMLElement).closest('button')) return
    cancelPress()
    const { clientX: x, clientY: y, pointerId: id } = e
    setPressing(true)
    press.current = {
      id, x, y,
      timer: window.setTimeout(() => {
        press.current = null
        setPressing(false)
        navigator.vibrate?.(12)
        setMenu({ x, y })
      }, 450),
    }
  }
  function onPressMove(e: PointerEvent) {
    const p = press.current
    if (p && e.pointerId === p.id && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) cancelPress()
  }

  /** Lê a área de transferência: imagem copiada (arquivo) ou link de imagem. `false` quando não há nada aproveitável. */
  async function pasteFromClipboard(): Promise<boolean> {
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((t) => ACCEPTED_IMAGE_TYPES.includes(t)) ?? item.types.find((t) => t.startsWith('image/'))
        if (type) {
          const blob = await item.getType(type)
          onFiles([new File([blob], `colada.${type.split('/')[1]}`, { type })])
          return true
        }
        if (item.types.includes('text/plain')) {
          const text = (await (await item.getType('text/plain')).text()).trim()
          if (isHttpUrl(text) && onUrl(text)) return true
        }
      }
    } catch {
      /* permissão negada ou área vazia */
    }
    return false
  }

  function addLink() {
    const v = link.trim()
    if (!v) return
    if (!isHttpUrl(v)) return setLinkError('Cole um link completo, começando com http:// ou https://')
    setLinkError(null)
    if (onUrl(v)) setLink('')
  }

  // colar com a zona em foco: imagem copiada (arquivo) ou texto com link
  function onPaste(e: ClipboardEvent) {
    const files = imagesOf(e.clipboardData.files)
    if (files.length) {
      e.preventDefault()
      e.stopPropagation() // o cartão também escuta colagens de imagem: evita enviar duas vezes
      onFiles(files)
      return
    }
    const text = e.clipboardData.getData('text').trim()
    if (text && isHttpUrl(text)) {
      e.preventDefault()
      onUrl(text)
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    setOver(false)
    const files = imagesOf(e.dataTransfer.files)
    if (files.length) return onFiles(files)
    // imagem arrastada de outra página do navegador: chega como link
    const uri = (e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain')).split('\n')[0]?.trim()
    if (uri) onUrl(uri)
  }

  return (
    <div className="imagefield">
      <div
        className={`dropzone ${over ? 'is-over' : ''} ${full ? 'is-full' : ''} ${pressing ? 'is-pressing' : ''}`}
        onPointerDown={onPressStart}
        onPointerMove={onPressMove}
        onPointerUp={cancelPress}
        onPointerCancel={cancelPress}
        onContextMenu={(e) => e.preventDefault()}
        tabIndex={0}
        role="group"
        aria-label="Imagens do item: cole, arraste ou escolha arquivos"
        onPaste={onPaste}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
      >
        <span className="drop-icon">
          <FaImage aria-hidden="true" />
        </span>
        <p>
          <span className="drop-mouse">
            <b>Cole</b> a imagem (Ctrl+V) ou <b>arraste</b> para cá
          </span>
          <span className="drop-touch">
            <b>Segure</b> aqui para colar ou escolha um arquivo
          </span>
        </p>
        <button type="button" className="btn btn-ghost btn-sm" disabled={full} onClick={() => input.current?.click()}>
          <FaArrowUp aria-hidden="true" /> Escolher arquivo
        </button>
        <input
          ref={input}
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

      {menu && <PasteMenu x={menu.x} y={menu.y} onPaste={pasteFromClipboard} onClose={closeMenu} />}

      <div className="linkrow">
        <label className="linkfield">
          <FaLink aria-hidden="true" />
          <input
            type="text"
            inputMode="url"
            placeholder="Link da imagem"
            aria-label="Link da imagem"
            value={link}
            disabled={full}
            onChange={(e) => {
              setLink(e.target.value)
              setLinkError(null)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                addLink()
              }
            }}
          />
        </label>
        <button type="button" className="btn btn-ghost btn-sm" disabled={full || !link.trim()} onClick={addLink}>
          Adicionar
        </button>
      </div>
      {linkError && (
        <p role="alert" className="field-error">
          {linkError}
        </p>
      )}

      {images.length > 0 && (
        <ul className="thumbs-admin" aria-label="Imagens adicionadas">
          {images.map((img, i) => (
            <li key={img.id} className={`thumb is-${img.status} ${i === 0 && img.status === 'ok' ? 'is-main' : ''}`}>
              <img src={img.preview} alt={`Imagem ${i + 1}`} referrerPolicy="no-referrer" loading="lazy" />
              {img.status === 'uploading' && (
                <span className="thumb-state" role="status" aria-label="Enviando imagem">
                  <FaSpinner className="spin" aria-hidden="true" />
                </span>
              )}
              {img.status === 'error' && (
                <span className="thumb-state is-error" title={img.error}>
                  <FaCircleExclamation aria-hidden="true" />
                </span>
              )}
              <button type="button" className="thumb-x" aria-label={`Remover imagem ${i + 1}`} onClick={() => onRemove(img.id)}>
                <FaXmark aria-hidden="true" />
              </button>
              {i === 0 && img.status === 'ok' ? (
                <span className="thumb-tag">Principal</span>
              ) : (
                img.status === 'ok' && (
                  <button type="button" className="thumb-tag is-action" onClick={() => onMain(img.id)}>
                    <FaStar aria-hidden="true" /> Principal
                  </button>
                )
              )}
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
      <p className="field-hint">{images.length}/{MAX_IMAGES} imagens. A primeira é a principal.</p>
    </div>
  )
}
