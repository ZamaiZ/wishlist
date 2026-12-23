import { AnimatePresence, animate, motion, useMotionValue, usePresence, useReducedMotion, useTransform } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { FaChevronLeft, FaChevronRight, FaXmark } from 'react-icons/fa6'
import { useDialogFocus } from '../hooks/useDialogFocus'
import { shouldDismiss } from './dismiss'
import '../styles/lightbox.css'

type Props = {
  open: boolean
  images: string[]
  index: number
  /** Nome do que está nas fotos, para leitor de tela. */
  alt: string
  onIndex: (i: number) => void
  onClose: () => void
  /** A foto na tela de origem: de onde ela cresce e para onde volta. */
  originOf: (i: number) => HTMLImageElement | null
}

const MAX_ZOOM = 4
const TAP_ZOOM = 2.5
const SPRING = { type: 'spring', stiffness: 320, damping: 34, mass: 0.9 } as const

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/** Onde a imagem é de fato desenhada dentro de uma caixa com `object-fit: contain`. */
function drawn(img: HTMLImageElement, box: DOMRect) {
  const w = img.naturalWidth || 1
  const h = img.naturalHeight || 1
  const k = Math.min(box.width / w, box.height / h)
  return { w: w * k, h: h * k, cx: box.left + box.width / 2, cy: box.top + box.height / 2 }
}

/** Foto em tela cheia: cresce de onde estava, desliza entre as outras, amplia e volta. */
export function Lightbox({ open, ...rest }: Props) {
  return createPortal(<AnimatePresence>{open && <Viewer key="lightbox" {...rest} />}</AnimatePresence>, document.body)
}

type Gesture = { mode: 'idle' | 'swipe' | 'pull' | 'pan' | 'pinch'; x: number; y: number; panX: number; panY: number; dist: number; zoom: number; moved: boolean; lastX: number; lastY: number; lastT: number; vx: number; vy: number }

function Viewer({ images, index, alt, onIndex, onClose, originOf }: Omit<Props, 'open'>) {
  const [present, done] = usePresence()
  const reduced = useReducedMotion() ?? false
  const root = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const photos = useRef<(HTMLImageElement | null)[]>([])
  const strip = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [flying, setFlying] = useState(true)
  const [zoomed, setZoomed] = useState(false)

  const fade = useMotionValue(0)
  const flyX = useMotionValue(0)
  const flyY = useMotionValue(0)
  const flyS = useMotionValue(1)
  const trackX = useMotionValue(0)
  const pullY = useMotionValue(0)
  const zoom = useMotionValue(1)
  const panX = useMotionValue(0)
  const panY = useMotionValue(0)
  // puxando para baixo: o fundo clareia e a foto encolhe junto
  const dim = useTransform(() => fade.get() * clamp(1 - pullY.get() / 450, 0.25, 1))
  const shrink = useTransform(pullY, [0, 450], [1, 0.72])

  useDialogFocus(
    root,
    () => {
      onClose()
      return true
    },
    present,
  )

  /** Deslocamento e escala que põem a foto exatamente em cima da de origem. */
  function flight() {
    const origin = originOf(index)
    const box = stage.current?.getBoundingClientRect()
    if (reduced || !origin?.naturalWidth || !box) return null
    const from = drawn(origin, origin.getBoundingClientRect())
    const to = drawn(origin, box)
    return { x: from.cx - to.cx, y: from.cy - to.cy, s: from.w / to.w }
  }

  useLayoutEffect(() => {
    const from = flight()
    animate(fade, 1, { duration: reduced ? 0.12 : 0.28 })
    if (!from) return setFlying(false)
    flyX.set(from.x)
    flyY.set(from.y)
    flyS.set(from.s)
    animate(flyX, 0, SPRING)
    animate(flyY, 0, SPRING)
    void animate(flyS, 1, SPRING).then(() => setFlying(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (present) return
    setFlying(true)
    const to = flight()
    const jobs = [animate(fade, 0, { duration: reduced ? 0.12 : 0.3 }), animate(zoom, 1, SPRING), animate(panX, 0, SPRING), animate(panY, 0, SPRING), animate(pullY, 0, SPRING)]
    if (to) jobs.push(animate(flyX, to.x, SPRING), animate(flyY, to.y, SPRING), animate(flyS, to.s, SPRING))
    void Promise.all(jobs).then(() => done?.())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [present])

  // a foto de origem some enquanto está "aqui em cima"
  useEffect(() => {
    const origin = originOf(index)
    if (!origin) return
    origin.style.visibility = 'hidden'
    return () => {
      origin.style.visibility = ''
    }
  }, [index, originOf])

  useLayoutEffect(() => {
    const el = stage.current!
    const measure = () => setWidth(el.clientWidth)
    measure()
    const o = new ResizeObserver(measure)
    o.observe(el)
    return () => o.disconnect()
  }, [])

  const lastWidth = useRef(0)
  useLayoutEffect(() => {
    zoom.set(1)
    panX.set(0)
    panY.set(0)
    setZoomed(false)
    // mudou o tamanho da tela: pula direto; mudou a foto: desliza
    if (lastWidth.current !== width || reduced) trackX.set(-index * width)
    else animate(trackX, -index * width, SPRING)
    lastWidth.current = width
    strip.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduced ? 'auto' : 'smooth' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, width])

  const go = (i: number) => i >= 0 && i < images.length && onIndex(i)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(index + 1)
      if (e.key === 'ArrowLeft') go(index - 1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  })

  /** Ponto da tela medido a partir do centro do palco. */
  function local(x: number, y: number) {
    const box = stage.current!.getBoundingClientRect()
    return { x: x - box.left - box.width / 2, y: y - box.top - box.height / 2 }
  }

  /** Até onde a foto ampliada pode andar sem abrir buraco. */
  function bounded(x: number, y: number, z: number) {
    const img = photos.current[index]
    const box = stage.current!.getBoundingClientRect()
    if (!img) return { x: 0, y: 0 }
    const size = drawn(img, box)
    const mx = Math.max(0, (size.w * z - box.width) / 2)
    const my = Math.max(0, (size.h * z - box.height) / 2)
    return { x: clamp(x, -mx, mx), y: clamp(y, -my, my) }
  }

  /** Amplia mantendo parado o ponto `at`. */
  function zoomAt(to: number, at: { x: number; y: number }, smooth: boolean) {
    const z = clamp(to, 1, MAX_ZOOM)
    const k = z / zoom.get()
    const pan = z === 1 ? { x: 0, y: 0 } : bounded(at.x - (at.x - panX.get()) * k, at.y - (at.y - panY.get()) * k, z)
    const set = (value: typeof zoom, target: number) => (smooth && !reduced ? void animate(value, target, SPRING) : value.set(target))
    set(zoom, z)
    set(panX, pan.x)
    set(panY, pan.y)
    setZoomed(z > 1)
  }

  // roda do mouse amplia; precisa ser não passivo para a página não rolar junto
  const wheel = useRef<(e: WheelEvent) => void>(null!)
  wheel.current = (e) => {
    e.preventDefault()
    zoomAt(zoom.get() * Math.exp(-e.deltaY * 0.002), local(e.clientX, e.clientY), false)
  }
  useEffect(() => {
    const el = stage.current!
    const onWheel = (e: WheelEvent) => wheel.current(e)
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<Gesture>(null!)
  const tap = useRef({ t: 0, x: 0, y: 0 })

  function begin(x: number, y: number): Gesture {
    return { mode: 'idle', x, y, panX: panX.get(), panY: panY.get(), dist: 0, zoom: zoom.get(), moved: false, lastX: x, lastY: y, lastT: performance.now(), vx: 0, vy: 0 }
  }

  function onPointerDown(e: ReactPointerEvent) {
    if (!present || e.button !== 0 || (e.target as HTMLElement).closest('button')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    trackX.stop()
    if (pointers.current.size === 1) {
      gesture.current = begin(e.clientX, e.clientY)
    } else if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      const mid = local((a.x + b.x) / 2, (a.y + b.y) / 2)
      gesture.current = { ...begin(mid.x, mid.y), mode: 'pinch', dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, moved: true }
      pullY.set(0)
      trackX.set(-index * width)
    }
  }

  function onPointerMove(e: ReactPointerEvent) {
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const g = gesture.current

    if (g.mode === 'pinch') {
      if (pointers.current.size < 2) return
      const [a, b] = [...pointers.current.values()]
      const mid = local((a.x + b.x) / 2, (a.y + b.y) / 2)
      const z = clamp((g.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / g.dist, 1, MAX_ZOOM)
      const k = z / g.zoom
      const pan = bounded(mid.x - (g.x - g.panX) * k, mid.y - (g.y - g.panY) * k, z)
      zoom.set(z)
      panX.set(pan.x)
      panY.set(pan.y)
      setZoomed(z > 1)
      return
    }

    const dx = e.clientX - g.x
    const dy = e.clientY - g.y
    const now = performance.now()
    const dt = Math.max(1, now - g.lastT)
    g.vx = ((e.clientX - g.lastX) / dt) * 1000
    g.vy = ((e.clientY - g.lastY) / dt) * 1000
    g.lastX = e.clientX
    g.lastY = e.clientY
    g.lastT = now

    if (!g.moved && Math.hypot(dx, dy) < 8) return
    if (!g.moved) {
      g.moved = true
      g.mode = zoom.get() > 1 ? 'pan' : Math.abs(dx) > Math.abs(dy) ? 'swipe' : dy > 0 ? 'pull' : 'idle'
    }
    if (g.mode === 'pan') {
      const pan = bounded(g.panX + dx, g.panY + dy, zoom.get())
      panX.set(pan.x)
      panY.set(pan.y)
    } else if (g.mode === 'swipe') {
      // nas pontas o arraste fica "pesado"
      const edge = (index === 0 && dx > 0) || (index === images.length - 1 && dx < 0)
      trackX.set(-index * width + (edge ? dx * 0.3 : dx))
    } else if (g.mode === 'pull') {
      pullY.set(Math.max(0, dy))
    }
  }

  function onPointerEnd(e: ReactPointerEvent) {
    if (!pointers.current.delete(e.pointerId)) return
    const g = gesture.current
    const cancelled = e.type === 'pointercancel'

    if (g.mode === 'pinch') {
      // sobrou um dedo: ele continua arrastando, sem contar como toque
      const rest = [...pointers.current.values()][0]
      if (rest) gesture.current = { ...begin(rest.x, rest.y), moved: true, mode: 'pan' }
      else if (zoom.get() < 1.05) zoomAt(1, { x: 0, y: 0 }, true)
      return
    }
    if (pointers.current.size) return

    const still = performance.now() - g.lastT > 100
    if (g.mode === 'swipe') {
      const dx = e.clientX - g.x
      const vx = still ? 0 : g.vx
      const step = cancelled ? 0 : dx < -width * 0.2 || vx < -500 ? 1 : dx > width * 0.2 || vx > 500 ? -1 : 0
      if (step && go(index + step) !== false) return
      animate(trackX, -index * width, SPRING)
    } else if (g.mode === 'pull') {
      if (!cancelled && shouldDismiss(pullY.get(), still ? 0 : g.vy)) return onClose()
      animate(pullY, 0, SPRING)
    } else if (!g.moved && !cancelled) {
      onTap(e.clientX, e.clientY)
    }
  }

  /** Toque no fundo fecha; dois toques na foto ampliam e desfazem. */
  function onTap(x: number, y: number) {
    const img = photos.current[index]
    if (!img) return
    const at = local(x, y)
    const size = drawn(img, stage.current!.getBoundingClientRect())
    const z = zoom.get()
    if (Math.abs(at.x - panX.get()) > (size.w * z) / 2 || Math.abs(at.y - panY.get()) > (size.h * z) / 2) return onClose()
    const now = performance.now()
    if (now - tap.current.t < 300 && Math.hypot(x - tap.current.x, y - tap.current.y) < 30) {
      tap.current.t = 0
      zoomAt(z > 1 ? 1 : TAP_ZOOM, at, true)
    } else tap.current = { t: now, x, y }
  }

  const many = images.length > 1

  return (
    <div ref={root} className="lb" role="dialog" aria-modal="true" aria-label={`Fotos de ${alt}`} tabIndex={-1} style={{ pointerEvents: present ? 'auto' : 'none' }}>
      <motion.div className="lb-bg" style={{ opacity: dim }} />

      <motion.header className="lb-top" style={{ opacity: dim }}>
        <span className="lb-count" aria-live="polite">
          {many && `${index + 1} / ${images.length}`}
        </span>
        <button type="button" className="lb-btn" aria-label="Fechar" title="Fechar (Esc)" onClick={onClose}>
          <FaXmark aria-hidden="true" />
        </button>
      </motion.header>

      <div ref={stage} className={`lb-stage ${zoomed ? 'is-zoomed' : ''}`} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}>
        <motion.div className="lb-layer" style={{ x: flyX, y: flyY, scale: flyS }}>
          <motion.div className="lb-layer" style={{ y: pullY, scale: shrink }}>
            <motion.div className="lb-layer" style={{ x: panX, y: panY, scale: zoom }}>
              <motion.div className="lb-layer" style={{ x: trackX }}>
                {images.map((url, i) => (
                  <div key={i} className="lb-slide" style={{ left: `${i * 100}%`, visibility: flying && i !== index ? 'hidden' : undefined }}>
                    <img
                      ref={(el) => {
                        photos.current[i] = el
                      }}
                      src={url}
                      alt={i === index ? `${alt}, foto ${i + 1}` : ''}
                      draggable={false}
                    />
                  </div>
                ))}
              </motion.div>
            </motion.div>
          </motion.div>
        </motion.div>

        {many && (
          <motion.div style={{ opacity: dim }}>
            <button type="button" className="lb-btn lb-arrow is-prev" aria-label="Foto anterior" disabled={index === 0} onClick={() => go(index - 1)}>
              <FaChevronLeft aria-hidden="true" />
            </button>
            <button type="button" className="lb-btn lb-arrow is-next" aria-label="Próxima foto" disabled={index === images.length - 1} onClick={() => go(index + 1)}>
              <FaChevronRight aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </div>

      <motion.div ref={strip} className="lb-strip" style={{ opacity: dim }}>
        {many &&
          images.map((url, i) => (
            <button key={i} type="button" aria-label={`Foto ${i + 1}`} aria-pressed={i === index} onClick={() => go(i)}>
              <img src={url} alt="" />
            </button>
          ))}
      </motion.div>
    </div>
  )
}
