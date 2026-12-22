import { useState } from 'react'
import { useWishlist } from '../../hooks/useWishlist'
import { createCategory, updateCategory } from '../../lib/api'
import { Reveal } from '../../motion/Reveal'
import { Confirm } from '../../overlay/Confirm'
import { Overlay } from '../../overlay/Overlay'
import { useToast } from '../../overlay/Toast'
import type { Category } from '../../types'
import { CATEGORY_ICONS } from './icons'

/** Criar (`category` nula) ou editar. O pai troca a `key` a cada abertura. */
export function CategoryEditor({ category, open, onClose }: { category: Category | null; open: boolean; onClose: () => void }) {
  const { reload } = useWishlist()
  const toast = useToast()
  const [name, setName] = useState(category?.name ?? '')
  const [icon, setIcon] = useState(category?.icon ?? 'tag')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ready = !!name.trim() && !saving
  const [asking, setAsking] = useState(false)
  const dirty = name !== (category?.name ?? '') || icon !== (category?.icon ?? 'tag')

  async function save() {
    if (!ready) return
    setSaving(true)
    setError(null)
    const err = category ? await updateCategory(category.id, { name, icon }) : await createCategory(name, icon)
    setSaving(false)
    if (err) return setError(err)
    toast(category ? 'Categoria atualizada.' : 'Categoria criada.')
    await reload()
    onClose()
  }

  return (
    <>
    <Overlay
      open={open}
      onClose={onClose}
      canClose={() => {
        if (saving) return false
        if (!dirty) return true
        setAsking(true)
        return false
      }}
      title={category ? 'Editar categoria' : 'Nova categoria'}
      footer={
        <button type="button" className="btn btn-primary" disabled={!ready} onClick={() => void save()}>
          {saving ? 'Salvando…' : 'Salvar'}
        </button>
      }
    >
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <Reveal>
          <label className="field">
            <span>Nome</span>
            <input type="text" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="ex.: Cozinha" data-autofocus={category ? undefined : true} />
          </label>
        </Reveal>
        {error && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}
        <fieldset className="pick">
          <legend>Ícone</legend>
          <div className="icon-grid">
            {Object.entries(CATEGORY_ICONS).map(([key, Icon]) => (
              <Reveal as="span" key={key} y={10}>
                <button type="button" aria-label={`Ícone ${key}`} aria-pressed={icon === key} onClick={() => setIcon(key)}>
                  <Icon aria-hidden="true" />
                </button>
              </Reveal>
            ))}
          </div>
        </fieldset>
      </form>
    </Overlay>
    <Confirm
      open={asking && open}
      title="Descartar alterações?"
      message="O que você mudou nesta categoria não foi salvo."
      confirmLabel="Descartar"
      danger
      onClose={() => setAsking(false)}
      onConfirm={() => {
        setAsking(false)
        onClose()
      }}
    />
    </>
  )
}
