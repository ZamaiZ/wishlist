import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import type { IconType } from 'react-icons'
import {
  FaArrowPointer, FaArrowRight, FaBroom, FaCheck, FaCircleExclamation, FaCloudArrowDown, FaDownload, FaFileArrowDown, FaFloppyDisk,
  FaImage, FaImages, FaKeyboard, FaLink, FaMoneyBillWave, FaPencil, FaTags, FaTriangleExclamation, FaXmark, FaExclamation,
} from 'react-icons/fa6'
import { formatBRL } from '../../../lib/format'
import { parseImportPrice } from '../../../lib/importPrice'
import { parseWishlist } from '../../../lib/wishlistMarkdown'
import type { Category } from '../../../types'

/* Cada cena é função só do tempo `t` (ms): pausar, voltar e "reduzir movimento" (t = fim) saem de graça. */
type SceneProps = { t: number; categories: Category[] }
export type Scene = { title: string; caption: string; ms: number; Icon: IconType; Stage: (p: SceneProps) => ReactNode }

const SPRING = { type: 'spring', stiffness: 320, damping: 26 } as const
/** Letras já "digitadas": começa em `start`, a `cps` por segundo. */
const typed = (text: string, t: number, start: number, cps = 32) => text.slice(0, Math.max(0, Math.floor(((t - start) / 1000) * cps)))
const price = (raw: string) => {
  const { cents } = parseImportPrice(raw)
  return cents == null ? '—' : formatBRL(cents)
}
const namesOf = (categories: Category[]) => (categories.length ? categories.map((c) => c.name) : ['Casa', 'Livros', 'Roupas'])

/** Aparece quando `on`; o lugar fica reservado para nada pular. */
function Pop({ on, x = 0, y = 12, className = '', children }: { on: boolean; x?: number; y?: number; className?: string; children?: ReactNode }) {
  return (
    <motion.div className={className} initial={false} animate={on ? { opacity: 1, x: 0, y: 0, scale: 1 } : { opacity: 0, x, y, scale: 0.94 }} transition={SPRING}>
      {children}
    </motion.div>
  )
}

/** Linha de Markdown com o que importa destacado. */
function Md({ text, caret, mark }: { text: string; caret?: boolean; mark?: boolean }) {
  const field = /^(- \*\*[^*]*:?\*?\*?)(.*)$/.exec(text)
  const kind = text.startsWith('##') ? 'is-item' : text.startsWith('>') ? 'is-note' : text.startsWith('#') ? 'is-title' : ''
  return (
    <div className={`g-line ${kind} ${mark ? 'is-mark' : ''}`}>
      {field ? (
        <>
          <em>{field[1]}</em>
          {field[2]}
        </>
      ) : (
        text || ' '
      )}
      {caret && <i className="g-caret" />}
    </div>
  )
}

function Download({ t, categories }: SceneProps) {
  const names = namesOf(categories).slice(0, 3)
  const lines = ['# Modelo de importação', '> Categorias disponíveis:', ...names.map((n) => `> - ${n}`), '', '## Cafeteira italiana', '- **Preço:** R$ 129,90']
  return (
    <div className="g-download">
      <motion.span className="g-button" initial={false} animate={{ scale: t > 700 && t < 950 ? 0.92 : 1 }}>
        <FaDownload /> Baixar modelo
      </motion.span>
      <Pop on={t > 950} y={-46} className="g-file">
        <FaFileArrowDown />
        <b>modelo-wishlist.md</b>
      </Pop>
      <Pop on={t > 1700} className="g-editor">
        {lines.map((l, i) => (
          <Pop key={i} on={t > 1900 + i * 200} x={-14} y={0}>
            <Md text={l} mark={t > 3900 && i > 0 && i < 2 + names.length} />
          </Pop>
        ))}
      </Pop>
      <Pop on={t > 3900} className="g-tip">
        <FaTags /> Suas categorias já vêm escritas. Copie de lá.
      </Pop>
    </div>
  )
}

const sample = (category: string) => `## Cafeteira italiana
- **Preço:** R$ 129,90
- **Categoria:** ${category}
- **Prioridade:** Alta
- **Descrição:** 6 xícaras, inox.
- **Foto:** cafeteira.jpg`

function Fill({ t, categories }: SceneProps) {
  const text = sample(namesOf(categories)[0])
  const now = typed(text, t, 300, 30)
  // o cartão só lê linhas completas, para não mostrar "R$ 1" no meio da digitação
  const done = now.length === text.length ? now : now.slice(0, now.lastIndexOf('\n') + 1)
  const item = parseWishlist(done).items[0]
  const cents = item ? parseImportPrice(item.price).cents : null
  const lines = now.split('\n')
  return (
    <div className="g-split">
      <div className="g-editor">
        <small>
          <FaKeyboard /> você escreve
        </small>
        {text.split('\n').map((_, i) => (
          <Md key={i} text={lines[i] ?? ''} caret={i === lines.length - 1 && now.length < text.length} />
        ))}
      </div>
      <FaArrowRight className="g-arrow" />
      <div className="g-card">
        <small>o app entende</small>
        <Pop on={!!item} className="g-card-top">
          <span className="g-thumb">{item?.photos.length ? <FaImage /> : null}</span>
          <b>{item?.title || ' '}</b>
        </Pop>
        <Pop on={cents != null} className="g-price mono">
          {cents != null ? formatBRL(cents) : ' '}
        </Pop>
        <div className="g-tags">
          <Pop on={!!item?.category} className="tag">
            {item?.category || ' '}
          </Pop>
          <Pop on={!!item?.priority} className="tag is-done">
            {item?.priority ? `Prioridade ${item.priority.toLowerCase()}` : ' '}
          </Pop>
        </div>
        <Pop on={!!item?.description} className="muted">
          {item?.description || ' '}
        </Pop>
      </div>
    </div>
  )
}

const FORMATS = ['R$29,99', 'R$ 29,99', 'R$29.99', 'R$ 29.99', '29,99', '29.99', '2999']

function Price({ t }: SceneProps) {
  const merged = t > 2400
  return (
    <div className="g-priced">
      <div className="g-orbit">
        {FORMATS.map((f, i) => {
          const angle = (i / FORMATS.length) * Math.PI * 2 - Math.PI / 2
          const shown = t > 200 + i * 170
          return (
            <motion.span
              key={f}
              className="g-format mono"
              style={{ x: '-50%', y: '-50%' }}
              initial={false}
              animate={{ left: merged ? '50%' : `${50 + 36 * Math.cos(angle)}%`, top: merged ? '50%' : `${50 + 38 * Math.sin(angle)}%`, opacity: shown && !merged ? 1 : 0, scale: shown && !merged ? 1 : 0.4 }}
              transition={{ ...SPRING, stiffness: 200 }}
            >
              {f}
            </motion.span>
          )
        })}
        <Pop on={merged} y={0} className="g-result mono">
          {price('2999')}
        </Pop>
        <Pop on={t > 3000} className="g-result-note">
          Qualquer uma dessas formas
        </Pop>
      </div>
      <Pop on={t > 4200} className="g-trap">
        <FaTriangleExclamation />
        <span>
          Valor cheio? Sem <b>R$</b>, número solto é centavo.
        </span>
      </Pop>
      <div className="g-versus">
        <Pop on={t > 5000} x={-24} y={0} className="g-pair is-bad">
          <span className="mono">150</span> <FaArrowRight /> <b className="mono">{price('150')}</b>
        </Pop>
        <Pop on={t > 5900} x={24} y={0} className="g-pair is-good">
          <span className="mono">R$ 150</span> <FaArrowRight /> <b className="mono">{price('R$ 150')}</b>
        </Pop>
      </div>
      <Pop on={t > 6900} className="muted g-small">
        Casas a mais arredondam: 29,995 vira {price('29,995')}.
      </Pop>
    </div>
  )
}

function Categories({ t, categories }: SceneProps) {
  const names = namesOf(categories).slice(0, 6)
  const right = names[0]
  const wrong = right.length > 3 ? right.slice(0, -1) : `${right}s`
  const fixing = t > 3900
  const value = fixing ? typed(right, t, 4100, 14) : t > 3400 ? wrong.slice(0, Math.max(0, wrong.length - Math.floor((t - 3400) / 45))) : typed(wrong, t, 700, 12)
  const bad = t > 2100 && !fixing
  const good = fixing && value === right
  return (
    <div className="g-cats">
      <div className="chips is-wrap">
        {names.map((n, i) => (
          <Pop key={n} on={t > 100 + i * 110} className="chip">
            <span className={good && n === right ? 'g-lit' : ''}>{n}</span>
          </Pop>
        ))}
      </div>
      <motion.div className={`g-editor g-field ${bad ? 'is-bad' : ''} ${good ? 'is-good' : ''}`} initial={false} animate={{ x: t > 2100 && t < 2600 ? [0, -10, 9, -6, 4, 0] : 0 }}>
        <Md text={`- **Categoria:** ${value}`} caret={!bad && !good} />
        {bad && <FaXmark />}
        {good && <FaCheck />}
      </motion.div>
      <Pop on={bad} className="g-tip is-bad">
        <FaCircleExclamation /> “{wrong}” não existe. A importação não cria categorias.
      </Pop>
      <Pop on={good && t > 5000} className="g-tip is-good">
        <FaCheck /> Igualzinho à sua lista. Ou apague a linha: fica “Sem categoria”.
      </Pop>
    </div>
  )
}

function Photos({ t }: SceneProps) {
  const files = ['cafeteira.jpg', 'detalhe.png']
  const inside = (i: number) => t > 1900 + i * 450
  const linked = t > 4400
  const count = files.filter((_, i) => inside(i)).length + (linked ? 1 : 0)
  // o álbum pulsa a cada foto que chega
  const pulse = [1900, 2350, 4400].some((at) => t > at && t < at + 180)
  return (
    <div className="g-photos">
      <div className="g-files">
        {files.map((f, i) => (
          <Pop key={f} on={t > 300 + i * 250} y={-24}>
            <motion.span className="g-photo" initial={false} animate={inside(i) ? { y: 120, scale: 0.4, opacity: 0 } : { y: 0, scale: 1, opacity: 1 }} transition={{ ...SPRING, stiffness: 160 }}>
              <FaImage />
              <small className="mono">{f}</small>
            </motion.span>
          </Pop>
        ))}
      </div>
      <motion.div className="g-card g-album" initial={false} animate={{ scale: pulse ? 1.04 : 1 }}>
        <b>Cafeteira italiana</b>
        <div className="g-slots">
          {[0, 1, 2].map((i) => (
            <span key={i} className={i < count ? 'is-full' : ''}>
              <Pop on={i < count} y={0}>
                <FaImage />
              </Pop>
            </span>
          ))}
        </div>
        <small className="muted mono">{count}/8 fotos · a primeira é a capa</small>
      </motion.div>
      <Pop on={t > 3300} className="g-editor">
        <Md text={`- **Foto:** ${typed('https://loja.com/foto.jpg', t, 3400, 40)}`} />
      </Pop>
      <Pop on={linked} className="g-tip">
        <FaCloudArrowDown /> Link é baixado e guardado no app.
      </Pop>
      <Pop on={t > 5400} className="g-tip is-good">
        <FaImages /> Arquivo do computador? Selecione junto do .md, com o mesmo nome.
      </Pop>
    </div>
  )
}

const MISTAKES = [
  { bad: 'Cafeteira italiana', good: '## Cafeteira italiana', why: 'Sem “##” o item não existe.' },
  { bad: '- Preço: cento e vinte', good: '- Preço: R$ 120,00', why: 'Preço é número.' },
  { bad: '- Preço: 120', good: '- Preço: R$ 120', why: '“120” sozinho são R$ 1,20.' },
  { bad: '- Foto: IMG_01.heic', good: '- Foto: cafeteira.jpg', why: 'Só JPG, PNG ou WebP.' },
]

function Mistakes({ t }: SceneProps) {
  return (
    <ul className="g-mistakes">
      {MISTAKES.map((m, i) => {
        const at = 200 + i * 1700
        return (
          <li key={m.bad}>
            <Pop on={t > at} x={-18} y={0} className="g-pair is-bad">
              <FaXmark />
              <span className={`mono ${t > at + 750 ? 'g-struck' : ''}`}>{m.bad}</span>
            </Pop>
            <Pop on={t > at + 750} x={18} y={0} className="g-pair is-good">
              <FaCheck />
              <span className="mono">{m.good}</span>
            </Pop>
            <Pop on={t > at + 750} y={4} className="muted g-small">
              {m.why}
            </Pop>
          </li>
        )
      })}
    </ul>
  )
}

function Fix({ t }: SceneProps) {
  const open = t > 1900
  const value = t < 2600 ? '12O' : t < 3100 ? '12O'.slice(0, Math.max(0, 3 - Math.floor((t - 2600) / 160))) : typed('129,90', t, 3100, 9)
  const fixed = value === '129,90'
  return (
    <div className="g-fix">
      <div className={`g-row ${fixed ? 'is-good' : 'is-bad'}`}>
        <span className={`tray-item is-${fixed ? 'ready' : 'error'}`}>
          <span className="tray-photo">
            <FaImage />
          </span>
          <motion.span key={String(fixed)} className="tray-badge" initial={{ scale: 0 }} animate={{ scale: 1 }}>
            {fixed ? <FaCheck /> : <FaExclamation />}
          </motion.span>
        </span>
        <b>Cafeteira</b>
      </div>
      <Pop on={t > 500 && !fixed} className="g-tip is-bad">
        <FaCircleExclamation /> Linha 12 · Preço: “12O” não é um preço.
      </Pop>
      <Pop on={open} y={-10} className={`g-input mono ${fixed ? 'is-good' : ''}`}>
        <span>R$</span> {value}
        {!fixed && <i className="g-caret" />}
      </Pop>
      <motion.span className="g-cursor" initial={false} animate={{ x: t < 900 ? 120 : 0, y: t < 900 ? 70 : t < 1900 ? 0 : 66, opacity: t > 700 && t < 4200 ? 1 : 0, scale: t > 1700 && t < 1900 ? 0.75 : 1 }} transition={SPRING}>
        <FaArrowPointer />
      </motion.span>
      <Pop on={t > 4700} className="g-after">
        <FaPencil />
        <span>
          Já salvou? <b>Toque no item</b> na lista e edite quando quiser.
        </span>
      </Pop>
    </div>
  )
}

function Save({ t }: SceneProps) {
  const items = [
    ['Cafeteira italiana', 'R$ 129,90'],
    ['Fone sem fio', 'R$ 299,99'],
    ['Tênis', 'R$ 350,00'],
  ]
  const saving = t > 2700
  const done = t > 4100
  return (
    <div className="g-save">
      <motion.div className="g-card" initial={false} animate={{ opacity: done ? 0 : 1, scale: done ? 0.85 : 1 }}>
        {items.map(([name, value], i) => (
          <Pop key={name} on={t > 300 + i * 350} x={-16} y={0} className="g-sum">
            <FaCheck />
            <span>{name}</span>
            <b className="mono">{value}</b>
          </Pop>
        ))}
        <motion.span className="g-button" initial={false} animate={{ scale: saving && t < 2950 ? 0.92 : 1 }}>
          <FaFloppyDisk /> {saving ? 'Salvando…' : 'Salvar 3'}
        </motion.span>
        <span className="g-bar">
          <i style={{ width: `${Math.max(0, Math.min(1, (t - 2900) / 1100)) * 100}%` }} />
        </span>
      </motion.div>
      <Pop on={done} y={0} className="g-gg">
        <span>
          <FaCheck />
        </span>
        <h3>
          Salvo. <em>gg</em>
        </h3>
      </Pop>
    </div>
  )
}

export const SCENES: Scene[] = [
  { title: 'Baixe o modelo', caption: 'Ele já vem no formato certo, com as suas categorias dentro.', ms: 6200, Icon: FaDownload, Stage: Download },
  { title: 'Escreva um item', caption: '“##” começa um item. Cada campo é uma linha. Só o nome é obrigatório.', ms: 8200, Icon: FaKeyboard, Stage: Fill },
  { title: 'Preço sem susto', caption: 'Escreva do seu jeito, mas cuidado com valores cheios.', ms: 9000, Icon: FaMoneyBillWave, Stage: Price },
  { title: 'Categoria certa', caption: 'Use o nome exatamente como está na sua lista.', ms: 7200, Icon: FaTags, Stage: Categories },
  { title: 'Fotos', caption: 'Por nome de arquivo ou por link. Até 8 por item.', ms: 7400, Icon: FaLink, Stage: Photos },
  { title: 'Evite estes erros', caption: 'Os quatro tropeços mais comuns.', ms: 8200, Icon: FaBroom, Stage: Mistakes },
  { title: 'Errou? Dá para editar', caption: 'A revisão aponta a linha e o campo. Corrija ali mesmo, nada se perde.', ms: 7200, Icon: FaPencil, Stage: Fix },
  { title: 'Confirma, salva, gg', caption: 'Você confere o resumo e grava tudo de uma vez.', ms: 6200, Icon: FaFloppyDisk, Stage: Save },
]
