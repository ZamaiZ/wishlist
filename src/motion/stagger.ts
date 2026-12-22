/** Espera de cada elemento do mesmo lote: 70 ms por posição, com teto para listas longas. */
export const staggerDelay = (order: number) => Math.min(order, 12) * 70
