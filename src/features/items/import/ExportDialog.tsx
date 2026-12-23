import { useState } from 'react'
import { FaFileArrowDown } from 'react-icons/fa6'
import { useWishlist } from '../../../hooks/useWishlist'
import { filterItems, sortItems, type Status } from '../../../lib/wishlist'
import { downloadText, exportMarkdown, MAX_IMPORT_ITEMS } from '../../../lib/wishlistMarkdown'
import { Overlay } from '../../../overlay/Overlay'
import { useToast } from '../../../overlay/Toast'
import { Reveal } from '../../../motion/Reveal'
import '../../../styles/import.css'

const CHOICES: { id: Status; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'pending', label: 'Por comprar' },
  { id: 'bought', label: 'Comprados' },
]

/** data local em aaaa-mm-dd */
const today = () => new Date().toLocaleDateString('sv-SE')

export function ExportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { items, categories } = useWishlist()
  const toast = useToast()
  const [status, setStatus] = useState<Status>('all')
  const of = (s: Status) => filterItems(items ?? [], { query: '', categoryId: null, status: s })
  const chosen = of(status)
  const fileName = `wishlist-${today()}.md`

  function download() {
    downloadText(fileName, exportMarkdown(sortItems(chosen, 'name'), categories ?? []))
    toast('Arquivo baixado.')
    onClose()
  }

  return (
    <Overlay
      open={open}
      onClose={onClose}
      title="Exportar lista"
      variant="confirm"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="btn btn-primary" data-autofocus disabled={!chosen.length} onClick={download}>
            <FaFileArrowDown aria-hidden="true" /> Baixar .md
          </button>
        </>
      }
    >
      <div className="imp-export">
        <Reveal className="segmented">
          {CHOICES.map((c) => (
            <button key={c.id} type="button" aria-pressed={status === c.id} onClick={() => setStatus(c.id)}>
              {c.label} · {of(c.id).length}
            </button>
          ))}
        </Reveal>
        <Reveal as="p" className="mono imp-filename">
          {fileName}
        </Reveal>
        <Reveal as="p" className="field-hint">
          Mesmo formato da importação. As fotos vão como links, não como arquivos: ao excluir um item, o link dele deixa de funcionar.
        </Reveal>
        {chosen.length > MAX_IMPORT_ITEMS && (
          <Reveal as="p" className="notice">
            A importação aceita {MAX_IMPORT_ITEMS} itens por vez. Para reimportar, divida o arquivo.
          </Reveal>
        )}
      </div>
    </Overlay>
  )
}
