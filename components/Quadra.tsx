'use client'

import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Avatar from '@/components/Avatar'
import { corHex, primeiroNome } from '@/lib/util'

export type JogadorQuadra = { id: string; lado: 'A' | 'B'; nome: string; avatar?: string | null; posicao?: string | null; vaga?: number | null }
export type NumerosJogo = { g: number; a: number; d: number; dg: number; s: number; m: number; pts: number }
type Lado = 'A' | 'B'
type Posicionado = JogadorQuadra & { x: number; y: number; goleiro: boolean }

/** Inclinação do piso. Os jogadores giram o mesmo tanto ao contrário para ficarem em pé. */
const ANGULO = 34

/** Vagas "ímã" de cada metade (y = 0 é o gol): 0 = goleiro, depois 3 fileiras de 3. */
export const VAGAS: { x: number; y: number }[] = [
  { x: 50, y: 14 },
  ...[38, 62, 86].flatMap((y) => [18, 50, 82].map((x) => ({ x, y }))),
]

/** Formação automática: goleiro perto do gol, linha em fileiras de 2 ou 3. */
function formacao(time: JogadorQuadra[]): Posicionado[] {
  const gkIdx = time.findIndex((j) => j.posicao === 'GOL')
  const goleiro = gkIdx >= 0 ? time[gkIdx] : null
  const linha = time.filter((_, i) => i !== gkIdx)
  const porFila = linha.length > 4 ? 3 : 2
  const filas: JogadorQuadra[][] = []
  for (let i = 0; i < linha.length; i += porFila) filas.push(linha.slice(i, i + porFila))
  const ys = filas.length <= 1 ? [55] : filas.length === 2 ? [46, 82] : filas.length === 3 ? [38, 62, 86] : filas.map((_, i) => 34 + (i * 54) / (filas.length - 1))
  const xs = (n: number) => (n === 1 ? [50] : n === 2 ? [30, 70] : n === 3 ? [18, 50, 82] : Array.from({ length: n }, (_, i) => 12 + (i * 76) / (n - 1)))
  const out: Posicionado[] = []
  if (goleiro) out.push({ ...goleiro, x: 50, y: 14, goleiro: true })
  filas.forEach((f, fi) => xs(f.length).forEach((x, i) => out.push({ ...f[i], x, y: ys[fi], goleiro: false })))
  return out
}

/** Vaga de cada jogador do time. Quem ainda não foi arrastado ganha a vaga livre mais perto da formação automática. */
function vagasDoTime(time: JogadorQuadra[]): Map<string, number> {
  const mapa = new Map<string, number>()
  const ocupadas = new Set<number>()
  for (const j of time) if (j.vaga != null && !ocupadas.has(j.vaga)) (mapa.set(j.id, j.vaga), ocupadas.add(j.vaga))
  for (const p of formacao(time.filter((j) => !mapa.has(j.id)))) {
    let melhor = -1
    let dist = Infinity
    VAGAS.forEach((v, i) => {
      if (ocupadas.has(i)) return
      const d = (v.x - p.x) ** 2 + (v.y - p.y) ** 2
      if (d < dist) (dist = d), (melhor = i)
    })
    if (melhor < 0) continue
    mapa.set(p.id, melhor)
    ocupadas.add(melhor)
  }
  return mapa
}

function posicionar(time: JogadorQuadra[]): Posicionado[] {
  // Ninguém arrastado ainda: formação pela posição de cada um (padrão)
  if (!time.some((j) => j.vaga != null)) return formacao(time)
  const mapa = vagasDoTime(time)
  return time.map((j) => {
    const v = VAGAS[mapa.get(j.id) ?? 0]
    return { ...j, x: v.x, y: v.y, goleiro: mapa.get(j.id) === 0 }
  })
}

type Arrasto = { id: string; lado: Lado; x0: number; y0: number; x: number; y: number; ativo: boolean; alvo: number | null }

export default function Quadra({
  jogadores,
  corA,
  corB,
  numeros,
  onTocar,
  onAdicionar,
  onMover,
}: {
  jogadores: JogadorQuadra[]
  corA: string
  corB: string
  numeros: Record<string, NumerosJogo>
  onTocar: (j: JogadorQuadra) => void
  onAdicionar?: (lado: Lado) => void
  /** Arrastar liberado: devolve a vaga de cada jogador do time depois de soltar (troca se a vaga estava ocupada). */
  onMover?: (lado: Lado, vagas: Record<string, number>) => void
}) {
  const plano = useRef<HTMLDivElement>(null)
  const [arrasto, setArrasto] = useState<Arrasto | null>(null)
  const arrastou = useRef(false)

  /** A vaga mais perto do dedo, medindo onde cada vaga aparece na tela (já com a perspectiva). */
  function vagaPerto(lado: Lado, x: number, y: number) {
    let melhor: number | null = null
    let dist = Infinity
    plano.current?.querySelectorAll<HTMLElement>(`[data-vaga][data-lado="${lado}"]`).forEach((el) => {
      const r = el.getBoundingClientRect()
      const d = (r.left + r.width / 2 - x) ** 2 + (r.top + r.height / 2 - y) ** 2
      if (d < dist) (dist = d), (melhor = Number(el.dataset.vaga))
    })
    return dist < 90 ** 2 ? melhor : null
  }

  function soltar() {
    const a = arrasto
    setArrasto(null)
    if (!a?.ativo || a.alvo == null || !onMover) return
    const time = jogadores.filter((j) => j.lado === a.lado)
    const mapa = vagasDoTime(time)
    const de = mapa.get(a.id)
    if (de === a.alvo) return
    for (const [id, v] of mapa) if (v === a.alvo && id !== a.id && de != null) mapa.set(id, de)
    mapa.set(a.id, a.alvo)
    onMover(a.lado, Object.fromEntries(mapa))
  }

  const time = (lado: Lado) => {
    const cor = lado === 'A' ? corA : corB
    const anel = corHex(cor) === '#0B0B0A' ? '#8A8A84' : corHex(cor)
    const lista = posicionar(jogadores.filter((j) => j.lado === lado))
    const topo = (y: number) => (lado === 'A' ? y / 2 : 100 - y / 2)
    const mostrandoVagas = arrasto?.ativo && arrasto.lado === lado
    return (
      <>
        {onMover &&
          VAGAS.map((v, i) => (
            <span
              key={`v-${lado}-${i}`}
              data-vaga={i}
              data-lado={lado}
              className={`q3-vaga${mostrandoVagas ? ' vis' : ''}${mostrandoVagas && arrasto?.alvo === i ? ' on' : ''}`}
              style={{ left: `${v.x}%`, top: `${topo(v.y)}%` }}
              aria-hidden="true"
            />
          ))}
        {lista.length === 0 && (
          <button
            className="q3-vazio"
            style={{ top: lado === 'A' ? '25%' : '75%', transform: `translate(-50%, -50%) rotateX(${-ANGULO}deg)` }}
            onClick={() => onAdicionar?.(lado)}
            disabled={!onAdicionar}
          >
            {onAdicionar ? '+ Escalar jogadores' : 'Sem jogadores'}
          </button>
        )}
        {lista.map((j) => (
          <span key={`s-${j.id}`} className="q3-sombra" style={{ left: `${j.x}%`, top: `${topo(j.y)}%` }} aria-hidden="true" />
        ))}
        {lista.map((j) => {
          const pts = numeros[j.id]?.pts ?? 0
          const sendoArrastado = arrasto?.ativo && arrasto.id === j.id
          return (
            <button
              key={j.id}
              className={`q3-jog${onMover ? ' arrastavel' : ''}`}
              style={{
                left: `${j.x}%`,
                top: `${topo(j.y)}%`,
                transform: `translate(-50%, -100%) rotateX(${-ANGULO}deg)`,
                opacity: sendoArrastado ? 0.3 : 1,
              }}
              onPointerDown={(e) => {
                if (!onMover || e.button !== 0) return
                arrastou.current = false
                setArrasto({ id: j.id, lado, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, ativo: false, alvo: null })
              }}
              onPointerMove={(e) => {
                if (!arrasto || arrasto.id !== j.id) return
                const ativo = arrasto.ativo || (e.clientX - arrasto.x0) ** 2 + (e.clientY - arrasto.y0) ** 2 > 64
                if (ativo && !arrasto.ativo) {
                  arrastou.current = true
                  e.currentTarget.setPointerCapture(e.pointerId)
                }
                setArrasto({ ...arrasto, x: e.clientX, y: e.clientY, ativo, alvo: ativo ? vagaPerto(lado, e.clientX, e.clientY) : null })
              }}
              onPointerUp={soltar}
              onPointerCancel={() => {
                arrastou.current = false
                setArrasto(null)
              }}
              onClick={() => {
                if (arrastou.current) return (arrastou.current = false)
                onTocar(j)
              }}
              aria-label={`${j.nome}${j.goleiro ? ', goleiro' : ''}. ${pts} pontos neste jogo. Toque para ver ou marcar lance${onMover ? ', ou arraste para mudar de lugar' : ''}.`}
            >
              <span className="q3-foto">
                <Avatar id={j.avatar} nome={j.nome} size={42} borda={anel} />
                {pts !== 0 && <span className={`quadra-pts${pts < 0 ? ' neg' : ''}`}>{pts > 0 ? `+${pts}` : pts}</span>}
                {j.goleiro && <span className="quadra-gk">GK</span>}
              </span>
              <span className="q3-nome">{primeiroNome(j.nome)}</span>
            </button>
          )
        })}
      </>
    )
  }

  const etiqueta = (lado: Lado) => {
    const cor = lado === 'A' ? corA : corB
    return (
      <span className={`q3-time ${lado === 'A' ? 'cima' : 'baixo'}`}>
        <span style={{ width: 8, height: 8, borderRadius: 4, background: corHex(cor), boxShadow: '0 0 0 1px #6b6b64' }} />
        {cor.toUpperCase()}
      </span>
    )
  }

  const fantasma = arrasto?.ativo ? jogadores.find((j) => j.id === arrasto.id) : null

  return (
    <div className="q3" role="group" aria-label="Quadra com os dois times">
      {etiqueta('A')}
      <div className="q3-cena">
        <div ref={plano} className="q3-plano" style={{ transform: `rotateX(${ANGULO}deg)` }}>
          <div className="q3-chao" aria-hidden="true" />
          <svg className="q3-linhas" viewBox="0 0 300 440" preserveAspectRatio="none" aria-hidden="true">
            <rect x="8" y="8" width="284" height="424" rx="6" />
            <line x1="8" y1="220" x2="292" y2="220" />
            <circle cx="150" cy="220" r="38" />
            <circle cx="150" cy="220" r="3" className="ponto" />
            <path d="M84 8 V54 Q150 88 216 54 V8" />
            <path d="M84 432 V386 Q150 352 216 386 V432" />
            <rect x="122" y="0" width="56" height="8" className="gol" />
            <rect x="122" y="432" width="56" height="8" className="gol" />
          </svg>
          {time('A')}
          {time('B')}
        </div>
      </div>
      {etiqueta('B')}
      {fantasma &&
        arrasto &&
        createPortal(
          <div className="q3-fantasma" style={{ left: arrasto.x, top: arrasto.y }} aria-hidden="true">
          <Avatar id={fantasma.avatar} nome={fantasma.nome} size={50} borda="var(--yel)" />
        </div>,
          document.body,
        )}
    </div>
  )
}
