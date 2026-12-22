/** Distância (px) ou velocidade (px/s) de arraste para baixo que fecha o painel. */
export const shouldDismiss = (offsetY: number, velocityY: number) => offsetY > 110 || (offsetY > 0 && velocityY > 500)
