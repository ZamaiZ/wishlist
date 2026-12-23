import { AnimatePresence, motion, useReducedMotion, type PanInfo } from 'motion/react'
import { useEffect, useState } from 'react'
import { FaChevronLeft, FaChevronRight, FaPause, FaPlay, FaRotateLeft } from 'react-icons/fa6'
import { Overlay } from '../../../overlay/Overlay'
import type { Category } from '../../../types'
import { SCENES } from './scenes'

/** Passo a passo animado, com um relógio só: play, pausa, voltar, avançar e arrastar. */
export function Guide({ open, onClose, categories }: { open: boolean; onClose: () => void; categories: Category[] }) {
  const reduced = useReducedMotion() ?? false
  const [at, setAt] = useState({ index: 0, t: 0, dir: 1 })
  const [playing, setPlaying] = useState(true)
  const scene = SCENES[at.index]
  const last = at.index === SCENES.length - 1
  // movimento reduzido: cada cena mostra o quadro final, e a pessoa avança no seu ritmo
  const t = reduced ? scene.ms : at.t
  const ended = at.t >= scene.ms

  function go(index: number, play = true) {
    if (index < 0 || index >= SCENES.length) return
    setAt((a) => ({ index, t: 0, dir: index >= a.index ? 1 : -1 }))
    setPlaying(play)
  }

  // abriu: começa do início
  useEffect(() => {
    if (!open) return
    setAt({ index: 0, t: 0, dir: 1 })
    setPlaying(true)
  }, [open])

  useEffect(() => {
    if (!open || !playing || reduced) return
    let previous = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      // teto no passo: aba em segundo plano não pula a cena inteira ao voltar
      const step = Math.min(100, now - previous)
      previous = now
      setAt((a) => ({ ...a, t: Math.min(SCENES[a.index].ms, a.t + step) }))
      frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [open, playing, reduced])

  useEffect(() => {
    if (!open || !playing || !ended) return
    if (last) setPlaying(false)
    else setAt((a) => ({ index: a.index + 1, t: 0, dir: 1 }))
  }, [open, playing, ended, last])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(at.index + 1)
      if (e.key === 'ArrowLeft') go(at.index - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, at.index])

  function swipe(_: unknown, info: PanInfo) {
    if (info.offset.x < -60) go(at.index + 1)
    if (info.offset.x > 60) go(at.index - 1)
  }

  const running = playing && !reduced && !(last && ended)

  return (
    <Overlay
      open={open}
      onClose={onClose}
      title="Como preencher"
      subtitle={`Passo ${at.index + 1} de ${SCENES.length}`}
      footer={
        <>
          {!reduced && (
            <button
              type="button"
              className="icon-btn"
              aria-label={running ? 'Pausar' : ended ? 'Ver de novo' : 'Continuar'}
              title={running ? 'Pausar' : ended ? 'Ver de novo' : 'Continuar'}
              onClick={() => (ended && !running ? go(at.index) : setPlaying(!running))}
            >
              {running ? <FaPause aria-hidden="true" /> : ended ? <FaRotateLeft aria-hidden="true" /> : <FaPlay aria-hidden="true" />}
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="btn btn-ghost" disabled={at.index === 0} onClick={() => go(at.index - 1)}>
            <FaChevronLeft aria-hidden="true" /> Voltar
          </button>
          <button type="button" className="btn btn-primary" data-autofocus onClick={() => (last ? onClose() : go(at.index + 1))}>
            {last ? 'Entendi' : 'Próximo'} {!last && <FaChevronRight aria-hidden="true" />}
          </button>
        </>
      }
    >
      <div className="guide">
        <div className="guide-progress">
          {SCENES.map((s, i) => (
            <button key={s.title} type="button" aria-label={`Passo ${i + 1}: ${s.title}`} aria-current={i === at.index ? 'step' : undefined} onClick={() => go(i)}>
              <i style={{ transform: `scaleX(${i < at.index ? 1 : i === at.index ? t / s.ms : 0})` }} />
            </button>
          ))}
        </div>
        <AnimatePresence mode="wait" initial={false} custom={at.dir}>
          <motion.div
            key={at.index}
            custom={at.dir}
            variants={{ in: (d: number) => ({ opacity: 0, x: reduced ? 0 : d * 40 }), on: { opacity: 1, x: 0 }, out: (d: number) => ({ opacity: 0, x: reduced ? 0 : d * -40 }) }}
            initial="in"
            animate="on"
            exit="out"
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="guide-head">
              <motion.span initial={reduced ? false : { rotate: -30, scale: 0.6 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 14 }}>
                <scene.Icon aria-hidden="true" />
              </motion.span>
              <div>
                <h3>{scene.title}</h3>
                <p className="muted">{scene.caption}</p>
              </div>
            </div>
            {/* o desenho é ilustrativo: o título e a legenda contam o mesmo para leitor de tela */}
            <motion.div className="guide-stage" aria-hidden="true" drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.12} onDragEnd={swipe}>
              <scene.Stage t={t} categories={categories} />
            </motion.div>
          </motion.div>
        </AnimatePresence>
      </div>
    </Overlay>
  )
}
