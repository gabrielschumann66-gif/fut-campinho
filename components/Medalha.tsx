import { useId } from 'react'
import { MEDALHAS, type Lugar } from '@/lib/medalhas'

/** brilho, claro, médio, escuro (mesmos metais da carta do jogador) e fundo do painel */
const METAL: Record<Lugar, { m: [string, string, string, string]; fundo: [string, string] }> = {
  1: { m: ['#fffbe0', '#f3d570', '#c9973a', '#7c5510'], fundo: ['#3a2a08', '#0d0a03'] },
  2: { m: ['#ffffff', '#d9dde2', '#9ba1a9', '#565c64'], fundo: ['#2f3338', '#0a0b0d'] },
  3: { m: ['#ffe9d6', '#e2a274', '#b06a3a', '#643415'], fundo: ['#381d0e', '#0d0603'] },
}

/** Escudo no mesmo desenho da carta: topo reto com bico e base curva em ponta */
const ESCUDO = 'M100 4 118 13H174Q190 13 190 29V146C190 174 168 181 146 189C124 198 110 211 100 230C90 211 76 198 54 189C32 181 10 174 10 146V29Q10 13 26 13H82Z'
const dentro = (k: number) => `translate(${(100 * (1 - k)).toFixed(1)} ${(112 * (1 - k)).toFixed(1)}) scale(${k})`

/** Bola de futebol lapidada: gomos claros em duas faces e pentágonos no tom escuro */
function bola(): [string, 0 | 1 | 2 | 3][] {
  const p = (r: number, graus: number, dx = 0, dy = 0) => {
    const a = (graus * Math.PI) / 180
    return `${(100 + dx + r * Math.cos(a)).toFixed(1)} ${(108 + dy + r * Math.sin(a)).toFixed(1)}`
  }
  const centro: [string, 3] = [`M${[0, 1, 2, 3, 4].map((i) => p(19, -90 + i * 72)).join('L')}Z`, 3]
  // tons por gomo, com a luz vindo do alto à esquerda
  const tons: [0 | 1 | 2 | 3, 0 | 1 | 2 | 3][] = [[1, 2], [2, 3], [3, 2], [1, 0], [0, 1]]
  return [
    centro,
    ...tons.flatMap(([t1, t2], i): [string, 0 | 1 | 2 | 3][] => {
      const a = -90 + i * 72
      const m = ((a + 36) * Math.PI) / 180
      const q = (r: number, g: number) => p(r, g, 3.5 * Math.cos(m), 3.5 * Math.sin(m))
      const face = (s: 1 | -1) => {
        const g = (x: number) => a + 36 + s * (36 - x)
        return `M${[q(17, a + 36), q(21, g(0)), q(38, g(0)), q(47, g(17)), q(57, g(13)), q(58, g(24)), q(58, a + 36)].join('L')}Z`
      }
      const fora = `M${[p(41, a), p(47, a + 14), p(60, a + 10), p(61.5, a), p(60, a - 10), p(47, a - 14)].join('L')}Z`
      return [[face(-1), t1], [face(1), t2], [fora, 3]]
    }),
  ]
}

/** Símbolos lapidados: cada face recebe um tom do metal (0 = brilho … 3 = escuro) */
const SIMBOLO: Record<Lugar, [string, 0 | 1 | 2 | 3][]> = {
  1: [
    ['M42 76 74 106 77 138H53Z', 1],
    ['M100 52 74 106 77 138H100Z', 0],
    ['M100 52 126 106 123 138H100Z', 2],
    ['M158 76 126 106 123 138H147Z', 3],
    ['M54 146H100V159H56Z', 1],
    ['M146 146H100V159H144Z', 2],
  ],
  2: [
    ['M120 48 58 118H94L106 98Z', 0],
    ['M94 118 81 172 144 98H106Z', 2],
  ],
  3: bola(),
}

/**
 * Medalha do top 3 da temporada, no estilo da carta: aro de metal, painel escuro e símbolo lapidado.
 * `misterio` esconde qual é (tela de revelação). Até 28px sai sem os detalhes finos. As estrelas embaixo contam quantas vezes o jogador ganhou.
 */
export default function Medalha({ lugar = 2, size = 20, vezes = 0, misterio = false }: { lugar?: Lugar; size?: number; vezes?: number; misterio?: boolean }) {
  const id = `md${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const { m, fundo } = METAL[lugar]
  const mini = size <= 28
  const estrelas = mini ? 0 : Math.min(5, vezes)
  const alt = estrelas ? 262 : 234
  return (
    <svg
      width={size}
      height={Math.round((size * alt) / 200)}
      viewBox={`0 0 200 ${alt}`}
      role="img"
      aria-label={misterio ? 'Medalha surpresa' : `Medalha ${MEDALHAS[lugar]}`}
      style={{ flexShrink: 0, display: 'block', ...(misterio ? { filter: 'grayscale(1) brightness(0.62)' } : null) }}
    >
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor={m[0]} />
          <stop offset="0.35" stopColor={m[1]} />
          <stop offset="0.7" stopColor={m[2]} />
          <stop offset="1" stopColor={m[1]} />
        </linearGradient>
        <linearGradient id={`${id}p`} x1="0" y1="0" x2="0.35" y2="1">
          <stop stopColor={fundo[0]} />
          <stop offset="1" stopColor={fundo[1]} />
        </linearGradient>
        <clipPath id={`${id}c`}>
          <path d={ESCUDO} transform={dentro(0.86)} />
        </clipPath>
      </defs>
      <path d={ESCUDO} fill={`url(#${id}g)`} />
      {!mini && <path d={ESCUDO} transform={dentro(0.975)} fill="none" stroke={m[0]} strokeWidth="2.5" opacity="0.85" />}
      <path d={ESCUDO} transform={dentro(mini ? 0.82 : 0.86)} fill={`url(#${id}p)`} />
      {!mini && (
        <>
          <g clipPath={`url(#${id}c)`} fill={m[1]}>
            <path d="M0 0H92L0 128Z" opacity="0.13" />
            <path d="M200 40V168L118 236Z" opacity="0.1" />
            <path d="M118 0H164L0 214V154Z" opacity="0.09" />
            <path d="M200 0V26L46 236H20Z" opacity="0.07" />
          </g>
          <path d={ESCUDO} transform={dentro(0.8)} fill="none" stroke={m[2]} strokeWidth="1.6" opacity="0.75" />
        </>
      )}
      <g transform={mini ? 'translate(-24 -25) scale(1.24)' : undefined}>
        {misterio ? (
          <path d="M71 86C71 65 83 53 101 53C119 53 131 64 131 80C131 92 125 99 116 106C111 110 110 113 110 119V124H90V117C90 106 94 100 102 94C108 89 110 86 110 81C110 75 107 71 101 71C95 71 91 76 91 86ZM89 135H111V157H89Z" fill={m[1]} />
        ) : (
          SIMBOLO[lugar].map(([d, tom]) => <path key={d} d={d} fill={m[tom]} />)
        )}
      </g>
      {Array.from({ length: estrelas }, (_, i) => (
        <path key={i} transform={`translate(${100 + (i - (estrelas - 1) / 2) * 28 - 12} 236)`} d="m12 2 2.9 6.6 7.1.7-5.4 4.8 1.6 7L12 17.3 5.8 21l1.6-7L2 9.3l7.1-.7Z" fill={m[1]} />
      ))}
    </svg>
  )
}
