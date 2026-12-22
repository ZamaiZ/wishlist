import { useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

/** Conta do valor atual até o novo. Com movimento reduzido, devolve o valor final. */
export function useCountUp(value: number, ms = 900): number {
  const reduced = useReducedMotion() ?? false
  const [shown, setShown] = useState(0)
  const from = useRef(0)

  useEffect(() => {
    if (reduced) return
    const start = performance.now()
    const origin = from.current
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / ms)
      const next = Math.round(origin + (value - origin) * (1 - Math.pow(1 - t, 3)))
      from.current = next
      setShown(next)
      if (t < 1) frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [value, ms, reduced])

  return reduced ? value : shown
}
