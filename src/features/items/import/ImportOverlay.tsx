import { useEffect, useRef, useState } from 'react'
import { FaArrowDown, FaArrowLeft, FaArrowRight, FaCircleQuestion, FaImages, FaRotateLeft, FaTrash } from 'react-icons/fa6'
import { publishDrafts, type useDraftItems } from '../../../hooks/useDraftItems'
import { useWishlist } from '../../../hooks/useWishlist'
import { insertItems } from '../../../lib/api'
import { buildImport, pendingPhotos, planPhotos, problemsOf, statusOf, unusedFiles, type ImportStatus, type ProblemField } from '../../../lib/importDraft'
import { buildTemplate, downloadText, parseWishlist } from '../../../lib/wishlistMarkdown'
import { Confirm } from '../../../overlay/Confirm'
import { Overlay } from '../../../overlay/Overlay'
import { Guide } from './Guide'
import { Tray } from '../sheet/Tray'
import { ReviewItem, type Jump } from './ReviewItem'
import { EMPTY_SOURCE, SourceStep, sourceText, type Source } from './SourceStep'
import { ConfirmStep, DoneStep } from './Summary'
import '../../../styles/import.css'

type Props = { open: boolean; onClose: () => void; d: ReturnType<typeof useDraftItems> }
type Filter = 'all' | 'error' | 'warning' | 'ready' | 'skipped'

const STEPS = ['Arquivo', 'Revisão', 'Confirmar']
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'error', label: 'Com erro' },
  { id: 'warning', label: 'Conferir' },
  { id: 'ready', label: 'Prontos' },
  { id: 'skipped', label: 'Ignorados' },
]
const matches = (status: ImportStatus, filter: Filter) => filter === 'all' || status === filter || (filter === 'ready' && status === 'uploading')

/** Importação em quatro tempos: arquivo, revisão, confirmação e pronto. A revisão fica salva no navegador. */
export function ImportOverlay({ open, onClose, d }: Props) {
  const { items, categories, reload } = useWishlist()
  const list = categories ?? []
  const [step, setStep] = useState<'review' | 'confirm' | 'done'>('review')
  const [source, setSource] = useState<Source>(EMPTY_SOURCE)
  const [error, setError] = useState<string | null>(null)
  const [unused, setUnused] = useState<string[]>([])
  const [filter, setFilter] = useState<Filter>('all')
  const [openId, setOpenId] = useState<string | null>(null)
  const [jump, setJump] = useState<Jump | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(0)
  const [discard, setDiscard] = useState(false)
  const [guide, setGuide] = useState(false)
  const photoInput = useRef<HTMLInputElement>(null)

  const imported = d.drafts.filter((x) => x.meta)
  const statuses = imported.map((draft) => ({ draft, status: statusOf(draft) }))
  const count = (f: Filter) => statuses.filter((s) => matches(s.status, f)).length
  const selected = statuses.filter((s) => s.status === 'ready' || s.status === 'warning').map((s) => s.draft)
  const uploading = statuses.filter((s) => s.status === 'uploading').length
  const withError = count('error')
  const view = step === 'done' ? 'done' : !imported.length ? 'source' : step === 'confirm' && selected.length ? 'confirm' : 'review'
  const stepIndex = view === 'source' ? 0 : view === 'review' ? 1 : 2

  const shown = statuses.filter((s) => matches(s.status, filter) || s.draft.id === openId)
  const active = (shown.find((s) => s.draft.id === openId) ?? shown[0])?.draft

  // a seleção gruda: corrigir um item não pula para outro
  useEffect(() => {
    if (view === 'review' && active && openId !== active.id) setOpenId(active.id)
  }, [view, active, openId])

  function select(id: string | null) {
    setJump(null)
    setOpenId(id)
  }

  function choose(next: Filter) {
    setFilter(next)
    if (!statuses.some((s) => s.draft.id === openId && matches(s.status, next))) select(statuses.find((s) => matches(s.status, next))?.draft.id ?? null)
  }

  function remove(id: string) {
    const at = shown.findIndex((s) => s.draft.id === id)
    select((shown[at + 1] ?? shown[at - 1])?.draft.id ?? null)
    d.removeCard(id)
  }

  function close() {
    if (step === 'done') setStep('review')
    onClose()
  }

  function start() {
    if (!items || !categories) return
    const parsed = parseWishlist(sourceText(source))
    if (parsed.error) return setError(parsed.error)
    const drafts = buildImport(parsed.items, categories, items, source.photos)
    const plan = planPhotos(drafts, source.photos)
    d.replaceAll(plan.drafts)
    d.dismissRestored()
    plan.jobs.forEach((j) => d.attach(j.draftId, j.imageId, j.source))
    setUnused(unusedFiles(plan.drafts, source.photos))
    setSource(EMPTY_SOURCE)
    setError(null)
    setFilter('all')
    setOpenId(null)
    setJump(null)
    setStep('review')
  }

  /** Casa fotos pendentes com os arquivos escolhidos agora e tenta de novo os links que falharam. */
  function retryPhotos(files: File[]) {
    const plan = planPhotos(d.drafts, files)
    d.replaceAll(plan.drafts)
    plan.jobs.forEach((j) => d.attach(j.draftId, j.imageId, j.source))
    if (files.length) setUnused(unusedFiles(plan.drafts, files))
  }

  function goTo(id: string, field: ProblemField) {
    setOpenId(id)
    setJump((j) => ({ id, field, n: (j?.n ?? 0) + 1 }))
  }

  /** O erro seguinte ao último visitado, em volta. */
  function nextError() {
    const bad = statuses.filter((s) => s.status === 'error').map((s) => s.draft)
    if (!bad.length) return
    const at = imported.findIndex((x) => x.id === jump?.id)
    const next = bad.find((x) => imported.indexOf(x) > at) ?? bad[0]
    if (filter !== 'all' && filter !== 'error') setFilter('all')
    goTo(next.id, problemsOf(next)[0].field)
  }

  async function save() {
    if (saving || !categories || !selected.length) return
    setSaving(true)
    setError(null)
    const result = await publishDrafts(selected, new Set(categories.map((c) => c.id)), insertItems)
    setSaving(false)
    if (result.error) return setError(result.error)
    d.removePublished(result.publishedIds)
    setSaved(result.publishedIds.length)
    setStep('done')
    setOpenId(null)
    void reload()
  }

  const missing = imported.some((x) => x.meta!.include && pendingPhotos(x).length > 0)

  const footer =
    view === 'source' ? (
      <>
        <span className="spacer" />
        <button type="button" className="btn btn-primary" disabled={!sourceText(source).trim() || !items || !categories} onClick={start}>
          Revisar itens <FaArrowRight aria-hidden="true" />
        </button>
      </>
    ) : view === 'review' ? (
      <>
        <button type="button" className="icon-btn is-danger" aria-label="Descartar importação" title="Descartar importação" onClick={() => setDiscard(true)}>
          <FaTrash aria-hidden="true" />
        </button>
        <span className="spacer" />
        {withError > 0 && (
          <button type="button" className="btn btn-ghost" onClick={nextError}>
            <FaArrowDown aria-hidden="true" /> Próximo erro
          </button>
        )}
        <button type="button" className="btn btn-primary" disabled={!selected.length || uploading > 0} onClick={() => setStep('confirm')}>
          {uploading > 0 ? `Enviando fotos (${uploading})` : `Continuar (${selected.length})`}
        </button>
      </>
    ) : view === 'confirm' ? (
      <>
        <button type="button" className="btn btn-ghost" disabled={saving}
          onClick={() => {
            setError(null)
            setStep('review')
          }}
        >
          <FaArrowLeft aria-hidden="true" /> Voltar
        </button>
        <span className="spacer" />
        <button type="button" className="btn btn-primary" disabled={saving} onClick={() => void save()}>
          {saving ? 'Salvando…' : `Salvar ${selected.length}`}
        </button>
      </>
    ) : (
      <>
        <span className="spacer" />
        {imported.length > 0 && (
          <button type="button" className="btn btn-ghost" onClick={() => setStep('review')}>
            Voltar à revisão
          </button>
        )}
        <button type="button" className="btn btn-primary" data-autofocus onClick={close}>
          Concluir
        </button>
      </>
    )

  return (
    <>
      <Overlay
        open={open}
        onClose={close}
        canClose={() => !saving}
        title="Importar itens"
        variant="drawer"
        tools={
          <button type="button" className="icon-btn" aria-label="Como preencher" title="Como preencher" onClick={() => setGuide(true)}>
            <FaCircleQuestion aria-hidden="true" />
          </button>
        }
        footer={footer}
      >
        {view !== 'done' && (
          <ol className="imp-steps" aria-label="Etapas">
            {STEPS.map((label, i) => (
              <li key={label} className={i < stepIndex ? 'is-past' : i === stepIndex ? 'is-now' : ''} aria-current={i === stepIndex ? 'step' : undefined}>
                <i>{i + 1}</i>
                {label}
              </li>
            ))}
          </ol>
        )}

        {view === 'source' && (
          <SourceStep
            value={source}
            categories={list}
            error={error}
            onChange={setSource}
            onError={setError}
            onGuide={() => setGuide(true)}
            onTemplate={() => downloadText('modelo-wishlist.md', buildTemplate(list))}
          />
        )}

        {view === 'review' && (
          <>
            {d.restored && (
              <p className="notice restore">
                <FaRotateLeft aria-hidden="true" />
                <span>Importação recuperada de onde você parou.</span>
                <button type="button" className="link-btn" onClick={d.dismissRestored}>
                  Ok
                </button>
              </p>
            )}
            {unused.length > 0 && <p className="notice imp-note">Nenhum item cita: {unused.join(', ')}.</p>}
            <div className="imp-tools">
              <div className="chips is-wrap" role="group" aria-label="Filtrar itens">
                {FILTERS.filter((f) => f.id === 'all' || f.id === filter || count(f.id) > 0).map((f) => (
                  <button key={f.id} type="button" className={`chip imp-filter is-${f.id}`} aria-pressed={filter === f.id} onClick={() => choose(f.id)}>
                    <b className="mono">{count(f.id)}</b> {f.label}
                  </button>
                ))}
              </div>
              {missing && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => photoInput.current?.click()}>
                  <FaImages aria-hidden="true" /> Anexar fotos que faltam
                </button>
              )}
              <input
                ref={photoInput}
                type="file"
                hidden
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  retryPhotos(Array.from(e.target.files ?? []))
                  e.target.value = ''
                }}
              />
            </div>
            {active && (
              <>
                <Tray
                  items={shown.map(({ draft, status }) => ({ id: draft.id, label: draft.title.trim() || 'Sem nome', cover: draft.images.find((i) => i.status !== 'error')?.preview, status }))}
                  selected={active.id}
                  onSelect={select}
                />
                <ReviewItem
                  key={active.id}
                  draft={active}
                  categories={list}
                  d={d}
                  jump={jump?.id === active.id ? jump : null}
                  onJump={(field) => goTo(active.id, field)}
                  onRetry={() => retryPhotos([])}
                  onRemove={() => remove(active.id)}
                />
              </>
            )}
          </>
        )}

        {view === 'confirm' && (
          <>
            {error && (
              <p role="alert" className="alert imp-note">
                {error}
              </p>
            )}
            <ConfirmStep selected={selected} categories={list} withError={withError} skipped={count('skipped')} />
          </>
        )}

        {view === 'done' && <DoneStep saved={saved} left={imported.length} />}
      </Overlay>

      <Guide open={guide} onClose={() => setGuide(false)} categories={list} />

      <Confirm
        open={discard}
        title="Descartar a importação?"
        message="Os itens em revisão e as fotos já enviadas serão apagados. O seu arquivo não é alterado."
        confirmLabel="Descartar"
        danger
        onClose={() => setDiscard(false)}
        onConfirm={() => {
          d.discardAll()
          setDiscard(false)
          setUnused([])
          setStep('review')
        }}
      />
    </>
  )
}
