import { useCallback, type ElementType, type HTMLAttributes } from 'react'
import { staggerDelay } from './stagger'

/* Um observador só: quem entra na tela no mesmo instante aparece em sequência, na ordem do documento. */
let observer: IntersectionObserver | null = null

function show(el: HTMLElement, delay: number) {
  el.style.setProperty('--delay', `${delay}ms`)
  el.dataset.in = ''
  // terminada a entrada, sai do caminho: nada de atraso em hover nem filtro pendurado
  window.setTimeout(() => (el.dataset.done = ''), delay + 800)
}

function getObserver() {
  return (observer ??= new IntersectionObserver(
    (entries) => {
      entries
        .filter((e) => e.isIntersecting)
        .map((e) => e.target as HTMLElement)
        .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
        .forEach((el, i) => {
          show(el, staggerDelay(i))
          observer!.unobserve(el)
        })
    },
    { threshold: 0.05 },
  ))
}

type Props = HTMLAttributes<HTMLElement> & { as?: ElementType; y?: number }

/** Entrada ao ficar visível (uma vez por montagem). Atributos `data-*` sobrevivem a novos renders. */
export function Reveal({ as: Tag = 'div', y, className = '', style, ...rest }: Props) {
  const ref = useCallback((el: HTMLElement | null) => {
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') return show(el, 0)
    const o = getObserver()
    if (!('done' in el.dataset)) o.observe(el)
    return () => o.unobserve(el)
  }, [])
  return <Tag ref={ref} className={`reveal ${className}`.trim()} style={y === undefined ? style : { ...style, ['--ry' as string]: `${y}px` }} {...rest} />
}
