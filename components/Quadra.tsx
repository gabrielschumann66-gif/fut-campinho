'use client'

import Avatar from '@/components/Avatar'
import { corHex, primeiroNome } from '@/lib/util'

export type JogadorQuadra = { id: string; lado: 'A' | 'B'; nome: string; avatar?: string | null; posicao?: string | null }
export type NumerosJogo = { g: number; a: number; d: number; dg: number; s: number; m: number; pts: number }

type Posicionado = JogadorQuadra & { x: number; y: number; goleiro: boolean }

/** Inclinação do piso. Os jogadores giram o mesmo tanto ao contrário para ficarem em pé. */
const ANGULO = 34

/** Distribui o time na metade dele: goleiro perto do gol, linha em fileiras de 2 ou 3. y = 0 é o gol. */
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

export default function Quadra({
  jogadores,
  corA,
  corB,
  numeros,
  onTocar,
  onAdicionar,
}: {
  jogadores: JogadorQuadra[]
  corA: string
  corB: string
  numeros: Record<string, NumerosJogo>
  onTocar: (j: JogadorQuadra) => void
  onAdicionar?: (lado: 'A' | 'B') => void
}) {
  const time = (lado: 'A' | 'B') => {
    const cor = lado === 'A' ? corA : corB
    const anel = corHex(cor) === '#0B0B0A' ? '#8A8A84' : corHex(cor)
    const lista = formacao(jogadores.filter((j) => j.lado === lado))
    const topo = (j: Posicionado) => (lado === 'A' ? j.y / 2 : 100 - j.y / 2)
    return (
      <>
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
          <span key={`s-${j.id}`} className="q3-sombra" style={{ left: `${j.x}%`, top: `${topo(j)}%` }} aria-hidden="true" />
        ))}
        {lista.map((j) => {
          const pts = numeros[j.id]?.pts ?? 0
          return (
            <button
              key={j.id}
              className="q3-jog"
              style={{ left: `${j.x}%`, top: `${topo(j)}%`, transform: `translate(-50%, -100%) rotateX(${-ANGULO}deg)` }}
              onClick={() => onTocar(j)}
              aria-label={`${j.nome}${j.goleiro ? ', goleiro' : ''}. ${pts} pontos neste jogo. Toque para ver ou marcar lance.`}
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

  const etiqueta = (lado: 'A' | 'B') => {
    const cor = lado === 'A' ? corA : corB
    return (
      <span className={`q3-time ${lado === 'A' ? 'cima' : 'baixo'}`}>
        <span style={{ width: 8, height: 8, borderRadius: 4, background: corHex(cor), boxShadow: '0 0 0 1px #6b6b64' }} />
        {cor.toUpperCase()}
      </span>
    )
  }

  return (
    <div className="q3" role="group" aria-label="Quadra com os dois times">
      {etiqueta('A')}
      <div className="q3-cena">
        <div className="q3-plano" style={{ transform: `rotateX(${ANGULO}deg)` }}>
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
    </div>
  )
}
