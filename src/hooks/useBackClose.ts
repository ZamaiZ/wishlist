import { useEffect, useRef } from 'react'

/**
 * Voltar (botão do celular, gesto, botão do navegador) fecha só o overlay aberto, sem navegar.
 * Cada overlay aberto empilha uma entrada no histórico com a mesma URL; o voltar consome essa entrada e fecha o overlay do topo.
 */
type Close = () => boolean | void
type Layer = { close: Close }

const MARK = '__backLayer'
const layers: Layer[] = []
let pushed = 0 // entradas-marcador que empilhamos e ainda estão no histórico
let ignore = 0 // popstates causados por nós mesmos (fechar por X/Esc/clique fora desfaz a entrada)
let listening = false

const isMarker = (state: unknown) => !!state && typeof state === 'object' && (state as Record<string, unknown>)[MARK] === true

function pushMarker() {
  const prev = window.history.state
  window.history.pushState({ ...(prev && typeof prev === 'object' ? prev : {}), [MARK]: true }, '', window.location.href)
  pushed++
}

function onPopState(e: PopStateEvent) {
  if (ignore > 0) {
    ignore--
    e.stopImmediatePropagation()
    return
  }
  if (layers.length > 0) {
    e.stopImmediatePropagation() // o router nem fica sabendo: a página continua a mesma
    pushed = Math.max(0, pushed - 1)
    // `false` = o overlay recusou fechar (alterações não salvas): recoloca a entrada, senão o próximo voltar sai da página
    if (layers[layers.length - 1].close() === false) pushMarker()
    return
  }
  if (isMarker(e.state)) {
    // marcador velho (voltou/avançou até uma entrada de um overlay que já fechou): pula
    e.stopImmediatePropagation()
    window.history.back()
  }
}

let settleTimer: number | undefined

/** Depois que a poeira baixa: sobrou marcador sem overlay (fechou por X/Esc/clique fora)? Desfaz a entrada. */
function settle() {
  settleTimer = undefined
  if (pushed <= layers.length) return
  if (isMarker(window.history.state)) {
    const extra = pushed - layers.length
    ignore++ // um go(-n) gera um único popstate
    pushed = layers.length
    window.history.go(-extra)
  } else {
    pushed = layers.length // já navegou para outra página: não mexe no histórico
  }
}

export function registerLayer(close: Close): () => void {
  if (!listening) {
    listening = true
    window.addEventListener('popstate', onPopState, true) // captura: antes do router
  }
  // Se há um marcador sobrando no topo (um overlay fechou e outro abriu, ou o StrictMode remontou), aproveita-o.
  const spare = pushed > layers.length && isMarker(window.history.state)
  if (!spare) pushMarker()
  const layer: Layer = { close }
  layers.push(layer)

  return () => {
    const i = layers.indexOf(layer)
    if (i >= 0) layers.splice(i, 1)
    window.clearTimeout(settleTimer)
    settleTimer = window.setTimeout(settle, 0)
  }
}

/** Enquanto `open`, o voltar chama `onClose` (em vez de navegar). */
export function useBackClose(open: boolean, onClose: Close) {
  const ref = useRef(onClose)
  ref.current = onClose
  useEffect(() => {
    if (!open) return
    return registerLayer(() => ref.current())
  }, [open])
}
