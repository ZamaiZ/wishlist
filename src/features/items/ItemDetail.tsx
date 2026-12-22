import { useState } from 'react'
import { FaArrowUpRightFromSquare, FaCheck, FaPen, FaRotateLeft, FaTrash } from 'react-icons/fa6'
import { formatBRL } from '../../lib/format'
import { isHttpUrl } from '../../lib/imageUpload'
import { Reveal } from '../../motion/Reveal'
import { Overlay } from '../../overlay/Overlay'
import { PRIORITIES, type Category, type Item } from '../../types'
import { iconOf } from '../categories/icons'

type Props = { open: boolean; item: Item; category?: Category; done: boolean; onClose: () => void; onToggle: () => void; onEdit: () => void; onDelete: () => void }

export function ItemDetail({ open, item, category, done, onClose, onToggle, onEdit, onDelete }: Props) {
  const [picked, setPicked] = useState(0)
  const Icon = iconOf(category?.icon)
  const main = item.images[picked] ?? item.images[0]
  const link = item.source_url && isHttpUrl(item.source_url) ? item.source_url : null

  return (
    <Overlay
      open={open}
      onClose={onClose}
      title={item.title}
      subtitle={category?.name ?? 'Sem categoria'}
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
          <div className="detail-main">{main ? <img src={main} alt={item.title} /> : <Icon aria-hidden="true" />}</div>
          {item.images.length > 1 && (
            <div className="detail-thumbs">
              {item.images.map((url, i) => (
                <button key={url} type="button" aria-label={`Ver imagem ${i + 1}`} aria-pressed={url === main} onClick={() => setPicked(i)}>
                  <img src={url} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </Reveal>
        <div className="detail-info">
          <Reveal as="p" className="detail-price">
            {item.price_cents == null ? 'sem preço' : formatBRL(item.price_cents)}
          </Reveal>
          <Reveal className="detail-tags">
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
              <a className="btn btn-ghost" href={link} target="_blank" rel="noreferrer">
                <FaArrowUpRightFromSquare aria-hidden="true" /> Abrir na loja
              </a>
            </Reveal>
          )}
        </div>
      </div>
    </Overlay>
  )
}
