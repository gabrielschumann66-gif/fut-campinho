'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ComMedalha } from '@/components/MedalhaDoNome'
import Avatar from '@/components/Avatar'
import { corHex, primeiroNome } from '@/lib/util'

export type JogadorQuadra = { id: string; lado: 'A' | 'B'; nome: string; avatar?: string | null; posicao?: string | null; vaga?: number | null }
export type NumerosJogo = { g: number; a: number; d: number; dg: number; t: number; s: number; m: number; pts: number }
type Lado = 'A' | 'B'
type Posicionado = JogadorQuadra & { x: number; y: number; goleiro: boolean }

/** Inclinação do piso. Os jogadores giram o mesmo tanto ao contrário para ficarem em pé. */
const ANGULO = 34

/**
 * Desenho fixo de cada metade (y = 0 é o gol): 0 = goleiro, 1 e 2 = dupla de trás (perto da zaga),
 * 3 e 4 = dupla da frente (perto do meio). Com mais de 5 no time, os outros vão para o centro (5 a 7).
 */
export const VAGAS: { x: number; y: number }[] = [
  { x: 50, y: 14 },
  { x: 18, y: 38 },
  { x: 82, y: 38 },
  { x: 18, y: 86 },
  { x: 82, y: 86 },
  { x: 50, y: 62 },
  { x: 50, y: 92 },
  { x: 50, y: 34 },
]
/** Quanto tempo segurar o dedo no jogador para começar a trocar de lugar */
const SEGURAR_MS = 400

/** Ordem de quem vai mais para trás: goleiro, zagueiro, lateral, volante, meia, atacante. */
const ATRAS: Record<string, number> = { GOL: 0, ZAG: 1, LAT: 2, VOL: 3, MEI: 4, ATA: 5 }

/** Vaga de cada jogador do time. Quem não tem vaga salva ganha uma livre pelo desenho e pela posição. */
function vagasDoTime(time: JogadorQuadra[]): Map<string, number> {
  const mapa = new Map<string, number>()
  const ocupadas = new Set<number>()
  for (const j of time)
    if (j.vaga != null && j.vaga >= 0 && j.vaga < VAGAS.length && !ocupadas.has(j.vaga)) (mapa.set(j.id, j.vaga), ocupadas.add(j.vaga))
  const resto = time.filter((j) => !mapa.has(j.id)).sort((x, y) => (ATRAS[x.posicao ?? ''] ?? 4.5) - (ATRAS[y.posicao ?? ''] ?? 4.5))
  // O goleiro de posição vai para o gol; sem ele, quem for mais de trás fica no gol
  for (const j of resto) {
    const livre = VAGAS.findIndex((_, i) => !ocupadas.has(i))
    if (livre < 0) break
    mapa.set(j.id, livre)
    ocupadas.add(livre)
  }
  return mapa
}

function posicionar(time: JogadorQuadra[]): Posicionado[] {
  const mapa = vagasDoTime(time)
  return time
    .filter((j) => mapa.has(j.id))
    .map((j) => {
      const v = VAGAS[mapa.get(j.id)!]
      return { ...j, x: v.x, y: v.y, goleiro: mapa.get(j.id) === 0 }
    })
}

/** pronto = segurou o tempo e pode arrastar; ativo = já está arrastando */
type Arrasto = { id: string; lado: Lado; x0: number; y0: number; x: number; y: number; pronto: boolean; ativo: boolean; alvo: number | null }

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
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pronto = useRef(false)

  // Depois de segurar, o dedo arrasta o jogador e a tela não rola
  useEffect(() => {
    const el = plano.current
    if (!el) return
    const travar = (e: TouchEvent) => {
      if (pronto.current) e.preventDefault()
    }
    el.addEventListener('touchmove', travar, { passive: false })
    return () => el.removeEventListener('touchmove', travar)
  }, [])

  function cancelarSegurar() {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }

  function largar() {
    cancelarSegurar()
    pronto.current = false
    setArrasto(null)
  }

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
    largar()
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
    const mostrandoVagas = arrasto?.pronto && arrasto.lado === lado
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
          const sendoArrastado = arrasto?.pronto && arrasto.id === j.id
          return (
            <button
              key={j.id}
              className={`q3-jog${onMover ? ' arrastavel' : ''}${arrasto?.pronto && arrasto.id === j.id ? ' segurando' : ''}`}
              style={{
                left: `${j.x}%`,
                top: `${topo(j.y)}%`,
                transform: `translate(-50%, -100%) rotateX(${-ANGULO}deg)`,
                opacity: sendoArrastado && arrasto?.ativo ? 0.3 : 1,
              }}
              onPointerDown={(e) => {
                if (!onMover || e.button !== 0) return
                arrastou.current = false
                pronto.current = false
                cancelarSegurar()
                const alvoEl = e.currentTarget
                const pointerId = e.pointerId
                setArrasto({ id: j.id, lado, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, pronto: false, ativo: false, alvo: null })
                // Só troca de lugar quem segura o dedo parado um instante (rolar a tela não mexe ninguém)
                timer.current = setTimeout(() => {
                  timer.current = null
                  pronto.current = true
                  arrastou.current = true
                  try {
                    alvoEl.setPointerCapture(pointerId)
                  } catch {}
                  navigator.vibrate?.(15)
                  setArrasto((a) => (a && a.id === j.id ? { ...a, pronto: true } : a))
                }, SEGURAR_MS)
              }}
              onPointerMove={(e) => {
                if (!arrasto || arrasto.id !== j.id) return
                if (!arrasto.pronto) {
                  // Mexeu antes do tempo: é rolagem, não arrasto
                  if ((e.clientX - arrasto.x0) ** 2 + (e.clientY - arrasto.y0) ** 2 > 100) largar()
                  return
                }
                setArrasto({ ...arrasto, x: e.clientX, y: e.clientY, ativo: true, alvo: vagaPerto(lado, e.clientX, e.clientY) })
              }}
              onPointerUp={soltar}
              onPointerCancel={() => {
                arrastou.current = false
                largar()
              }}
              onContextMenu={(e) => onMover && e.preventDefault()}
              onClick={() => {
                if (arrastou.current) return (arrastou.current = false)
                onTocar(j)
              }}
              aria-label={`${j.nome}${j.goleiro ? ', goleiro' : ''}. ${pts} pontos neste jogo. Toque para ver ou marcar lance${onMover ? ', ou segure e arraste para trocar de lugar' : ''}.`}
            >
              <span className="q3-foto">
                <Avatar id={j.avatar} nome={j.nome} size={42} borda={anel} />
                {pts !== 0 && <span className={`quadra-pts${pts < 0 ? ' neg' : ''}`}>{pts > 0 ? `+${pts}` : pts}</span>}
                {j.goleiro && <span className="quadra-gk">GK</span>}
              </span>
              <ComMedalha id={j.id} tam={14}><span className="q3-nome">{primeiroNome(j.nome)}</span></ComMedalha>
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

  const fantasma = arrasto?.pronto && arrasto.ativo ? jogadores.find((j) => j.id === arrasto.id) : null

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
