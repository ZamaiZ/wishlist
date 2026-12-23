import { useCallback, useRef, useState } from 'react'
import { FaArrowUpRightFromSquare, FaCheck, FaExpand, FaPen, FaRotateLeft, FaTrash } from 'react-icons/fa6'
import { formatBRL } from '../../lib/format'
import { isHttpUrl } from '../../lib/imageUpload'
import { Reveal } from '../../motion/Reveal'
import { Lightbox } from '../../overlay/Lightbox'
import { Overlay } from '../../overlay/Overlay'
import { PRIORITIES, type Category, type Item } from '../../types'
import { iconOf } from '../categories/icons'

type Props = { open: boolean; item: Item; category?: Category; done: boolean; onClose: () => void; onToggle: () => void; onEdit: () => void; onDelete: () => void }

export function ItemDetail({ open, item, category, done, onClose, onToggle, onEdit, onDelete }: Props) {
  const [picked, setPicked] = useState(0)
  const [viewing, setViewing] = useState(false)
  const hero = useRef<HTMLDivElement>(null)
  const photos = useRef<(HTMLImageElement | null)[]>([])
  const Icon = iconOf(category?.icon)
  const count = item.images.length
  const index = Math.max(0, Math.min(picked, count - 1))
  const link = item.source_url && isHttpUrl(item.source_url) ? item.source_url : null
  const originOf = useCallback((i: number) => photos.current[i] ?? null, [])

  function show(i: number, behavior: ScrollBehavior) {
    setPicked(i)
    hero.current?.scrollTo({ left: i * hero.current.clientWidth, behavior })
  }

  return (
    <>
      <Overlay
        open={open}
        onClose={onClose}
        title="Desejo"
        variant="drawer"
        footer={
          <>
            <button type="button" className="icon-btn is-danger" aria-label="Excluir" title="Excluir" onClick={onDelete}>
              <FaTrash aria-hidden="true" />
            </button>
            <span className="spacer" />
            <button type="button" className="btn btn-ghost" onClick={onEdit}>
              <FaPen aria-hidden="true" /> Editar
            </button>
            <button type="button" className="btn btn-primary" onClick={onToggle}>
              {done ? <FaRotateLeft aria-hidden="true" /> : <FaCheck aria-hidden="true" />} {done ? 'Desfazer' : 'Comprei'}
            </button>
          </>
        }
      >
        <div className="detail">
          <Reveal className="detail-media">
            {count === 0 ? (
              <div className="detail-empty">
                <Icon aria-hidden="true" />
              </div>
            ) : (
              <div className="detail-frame">
                <div
                  ref={hero}
                  className="detail-hero"
                  // com o visualizador aberto é ele quem manda na foto escolhida
                  onScroll={(e) => !viewing && setPicked(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
                >
                  {item.images.map((url, i) => (
                    <button key={i} type="button" className="detail-slide" aria-label={`Ampliar a foto ${i + 1} de ${count}`} onClick={() => {
                        setPicked(i)
                        setViewing(true)
                      }}
                    >
                      <img
                        ref={(el) => {
                          photos.current[i] = el
                        }}
                        src={url}
                        alt={item.title}
                        loading={i === 0 ? 'eager' : 'lazy'}
                      />
                    </button>
                  ))}
                </div>
                <span className="detail-expand" aria-hidden="true">
                  <FaExpand />
                </span>
              </div>
            )}
            {count > 1 && (
              <div className="detail-thumbs">
                {item.images.map((url, i) => (
                  <button key={i} type="button" aria-label={`Ver imagem ${i + 1}`} aria-pressed={i === index} onClick={() => show(i, 'smooth')}>
                    <img src={url} alt="" loading="lazy" />
                  </button>
                ))}
              </div>
            )}
          </Reveal>

          <Reveal>
            <h3 className="detail-title">{item.title}</h3>
            <p className="detail-price">{item.price_cents == null ? 'sem preço' : formatBRL(item.price_cents)}</p>
          </Reveal>
          <Reveal className="detail-tags">
            <span className="tag">
              <Icon aria-hidden="true" /> {category?.name ?? 'Sem categoria'}
            </span>
            <span className="tag">Prioridade {PRIORITIES.find((p) => p.id === item.priority)?.label.toLowerCase()}</span>
            {done && <span className="tag is-done">Comprado{item.purchased_at && ` em ${new Date(item.purchased_at).toLocaleDateString('pt-BR')}`}</span>}
          </Reveal>
          {item.description && (
            <Reveal as="p" className="detail-desc">
              {item.description}
            </Reveal>
          )}
          {link && (
            <Reveal>
              <a className="btn btn-ghost btn-block" href={link} target="_blank" rel="noreferrer">
                <FaArrowUpRightFromSquare aria-hidden="true" /> Abrir na loja
              </a>
            </Reveal>
          )}
        </div>
      </Overlay>

      <Lightbox open={open && viewing && count > 0} images={item.images} index={index} alt={item.title} onIndex={(i) => show(i, 'auto')} onClose={() => setViewing(false)} originOf={originOf} />
    </>
  )
}
