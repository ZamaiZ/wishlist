// Gera os ícones do app instalável: "W" em Instrument Serif itálico, manteiga sobre verde-garrafa.
// O texto vira contorno com opentype.js (sem depender de fontes do sistema) e o sharp exporta os PNGs.
// Uso: node tools/build-pwa-icons.mjs
import { mkdir, readFile } from 'node:fs/promises'
import opentype from 'opentype.js'
import sharp from 'sharp'

const OUT = 'public/img/pwa'
const FONT = 'node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff'
const BG = '#15332a'
const INK = '#f0c653'

const buf = await readFile(FONT)
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))
const path = font.getPath('W', 0, 0, 100)
const box = path.getBoundingBox()
const gw = box.x2 - box.x1
const gh = box.y2 - box.y1

/** `safe`: fração do lado ocupada pela letra (maskable precisa caber no círculo central de 80%). */
function svg(size, safe) {
  const s = (size * safe) / Math.max(gw, gh)
  const x = size / 2 - (box.x1 + gw / 2) * s
  const y = size / 2 - (box.y1 + gh / 2) * s
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
      `<rect width="${size}" height="${size}" fill="${BG}"/>` +
      `<path d="${path.toPathData(2)}" fill="${INK}" transform="translate(${x} ${y}) scale(${s})"/></svg>`,
  )
}

await mkdir(OUT, { recursive: true })
for (const [name, size, safe] of [
  ['icon-192.png', 192, 0.62],
  ['icon-512.png', 512, 0.62],
  ['maskable-512.png', 512, 0.5],
  ['apple-touch-180.png', 180, 0.62],
]) {
  await sharp(svg(size, safe)).png({ compressionLevel: 9 }).toFile(`${OUT}/${name}`)
  console.log(name)
}
