import { useId } from 'react'
import { MEDALHAS, type Lugar } from '@/lib/medalhas'

/** claro, médio, escuro, contorno, esmalte (centro e borda), brilho de trás */
const COR: Record<Lugar, { m: [string, string, string, string]; e: [string, string]; luz: string }> = {
  1: { m: ['#fffbe0', '#f0c84f', '#8f5f0b', '#2c1a02'], e: ['#ff7a12', '#6b1500'], luz: '#ffb41f' },
  2: { m: ['#ffffff', '#c6ced8', '#596474', '#10151c'], e: ['#3f86ff', '#07184a'], luz: '#7db4ff' },
  3: { m: ['#ffe2c6', '#d5864a', '#6b3012', '#1f0b03'], e: ['#4a2016', '#0d0403'], luz: '#ff5a14' },
}

const ESCUDO = 'M120 20C146 35 176 42 206 40V128C206 184 167 221 120 244C73 221 34 184 34 128V40C64 42 94 35 120 20Z'
const n1 = (x: number) => Number(x.toFixed(1))
/** Encolhe em volta do centro do escudo */
const dentro = (k: number) => `translate(${n1(120 * (1 - k))} ${n1(130 * (1 - k))}) scale(${k})`
const ponto = (cx: number, cy: number, r: number, graus: number) => `${n1(cx + r * Math.cos((graus * Math.PI) / 180))} ${n1(cy + r * Math.sin((graus * Math.PI) / 180))}`
const poligono = (cx: number, cy: number, r: number, giro: number, lados = 5) => `M${Array.from({ length: lados }, (_, i) => ponto(cx, cy, r, giro + (i * 360) / lados)).join('L')}Z`
const estrela = (cx: number, cy: number, r: number) => `M${Array.from({ length: 10 }, (_, i) => ponto(cx, cy, i % 2 ? r * 0.42 : r, -90 + i * 36)).join('L')}Z`

const RAIO = 'M136 62 78 140h31l-13 60 68-88h-34l20-50Z'
const GARRA = 'M7 -72C21 -28 16 28 -12 70C-6 28 -8 -16 -13 -42C-8 -50 1 -60 7 -72Z'
const GARRAS = [
  { x: 87, y: 126, k: 0.8 },
  { x: 124, y: 130, k: 0.98 },
  { x: 160, y: 122, k: 0.8 },
]

/** Desenha um lado e espelha o outro */
const Par = ({ children }: { children: React.ReactNode }) => (
  <>
    <g>{children}</g>
    <g transform="translate(240 0) scale(-1 1)">{children}</g>
  </>
)

/** Bola de futebol em relevo (medalha Lenda) */
function Bola({ metal, escuro }: { metal: string; escuro: string }) {
  const cx = 120, cy = 132, r = 52
  return (
    <>
      <circle cx={cx} cy={cy + 5} r={r + 2} fill="#000" opacity="0.45" />
      <circle cx={cx} cy={cy} r={r} fill={metal} stroke={escuro} strokeWidth="3" />
      <g fill={escuro} stroke={escuro} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
        <path d={poligono(cx, cy, 18, -90)} />
        {Array.from({ length: 5 }, (_, i) => {
          const a = -90 + i * 72
          return (
            <g key={i}>
              <path d={`M${ponto(cx, cy, 18, a)}L${ponto(cx, cy, 34, a)}`} fill="none" />
              <path d={`M${ponto(cx, cy, 34, a)}L${ponto(cx, cy, 43, a + 17)}L${ponto(cx, cy, 51, a + 12)}A51 51 0 0 0 ${ponto(cx, cy, 51, a - 12)}L${ponto(cx, cy, 43, a - 17)}Z`} />
              <path d={`M${ponto(cx, cy, 43, a + 17)}L${ponto(cx, cy, 43, a + 55)}`} fill="none" />
            </g>
          )
        })}
      </g>
      <ellipse cx="103" cy="103" rx="24" ry="13" transform="rotate(-38 103 103)" fill="#fff" opacity="0.4" />
    </>
  )
}

/**
 * Medalha do top 3 da temporada.
 * Até 40px sai a versão simples (só o escudo e o símbolo); acima disso, a completa com louros, asas ou garras.
 * As estrelas embaixo contam quantas vezes o jogador ganhou.
 */
export default function Medalha({ lugar, size = 20, vezes = 0, apagada = false }: { lugar: Lugar; size?: number; vezes?: number; apagada?: boolean }) {
  const id = `md${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const { m, e, luz } = COR[lugar]
  const u = (s: string) => `url(#${id}${s})`
  const mini = size <= 40
  const [x, y, w, h] = mini ? [28, 14, 184, 236] : [-46, -34, 332, 318]
  const nEstrelas = mini ? 0 : Math.min(5, vezes)

  const simbolo =
    lugar === 1 ? (
      mini ? (
        <path d="M66 168 54 84l38 32 28-50 28 50 38-32-12 84Z" fill={u('m')} />
      ) : (
        <Bola metal={u('b')} escuro={m[3]} />
      )
    ) : lugar === 2 ? (
      <>
        <path d={RAIO} transform="translate(4 7)" fill="#000" opacity="0.45" />
        <path d={RAIO} fill={u('m')} stroke={m[3]} strokeWidth={mini ? 0 : 5} strokeLinejoin="round" paintOrder="stroke" />
        {!mini && <path d="M136 62 78 140h31l4-9H96l47-60 3-9Z" fill="#fff" opacity="0.75" />}
      </>
    ) : (
      GARRAS.map((g) => (
        <g key={g.x} transform={`translate(${g.x} ${g.y}) rotate(14) scale(${mini ? 1.15 : g.k})`}>
          <path d={GARRA} transform="translate(4 5)" fill="#000" opacity="0.5" />
          <path d={GARRA} fill={u('f')} stroke={u('m')} strokeWidth={mini ? 5 : 4.5} strokeLinejoin="round" paintOrder="stroke" />
          {!mini && <path d="M3 -58C13 -24 11 18 -5 52C2 18 3 -22 -5 -54Z" fill="#fff3b0" opacity="0.75" />}
        </g>
      ))
    )

  return (
    <svg
      width={size}
      height={n1((size * h) / w)}
      viewBox={`${x} ${y} ${w} ${h}`}
      role="img"
      aria-label={`Medalha ${MEDALHAS[lugar]}${apagada ? ' (ainda não conquistada)' : ''}`}
      style={{ flexShrink: 0, display: 'block', ...(apagada ? { filter: 'grayscale(0.85) brightness(0.42)' } : null) }}
    >
      <defs>
        <linearGradient id={`${id}m`} x1="0" y1="0" x2="0.55" y2="1">
          <stop stopColor={m[0]} />
          <stop offset="0.38" stopColor={m[1]} />
          <stop offset="0.52" stopColor={m[0]} />
          <stop offset="0.66" stopColor={m[1]} />
          <stop offset="1" stopColor={m[2]} />
        </linearGradient>
        <linearGradient id={`${id}r`} x1="0" y1="0" x2="0.4" y2="1">
          <stop stopColor={m[2]} />
          <stop offset="0.55" stopColor={m[1]} />
          <stop offset="1" stopColor={m[0]} />
        </linearGradient>
        <radialGradient id={`${id}e`} cx="0.5" cy="0.42" r="0.68">
          <stop stopColor={e[0]} />
          <stop offset="1" stopColor={e[1]} />
        </radialGradient>
        {!mini && (
          <>
            <radialGradient id={`${id}b`} cx="0.35" cy="0.28" r="0.85">
              <stop stopColor={m[0]} />
              <stop offset="0.5" stopColor={m[1]} />
              <stop offset="1" stopColor={m[2]} />
            </radialGradient>
            <radialGradient id={`${id}l`}>
              <stop stopColor={luz} stopOpacity="0.5" />
              <stop offset="1" stopColor={luz} stopOpacity="0" />
            </radialGradient>
            <clipPath id={`${id}c`}>
              <path d={ESCUDO} transform={dentro(0.8)} />
            </clipPath>
            <clipPath id={`${id}d`}>
              <path d={ESCUDO} />
            </clipPath>
          </>
        )}
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#ffd84a" />
          <stop offset="0.5" stopColor="#ff7a12" />
          <stop offset="1" stopColor="#e02d00" />
        </linearGradient>
      </defs>

      {!mini && (
        <>
          {!apagada && <circle cx="120" cy="126" r="158" fill={u('l')} />}
          {lugar === 1 && (
            <Par>
              <path d="M112 262C54 256 6 214 -4 150C-9 116 -2 84 14 58" fill="none" stroke={m[2]} strokeWidth="5" strokeLinecap="round" />
              {[
                [84, 254, 8], [58, 243, 20], [34, 225, 34], [15, 202, 50], [2, 175, 66], [-4, 146, 82], [-3, 116, 96], [5, 87, 110],
              ].map(([lx, ly, g]) => (
                <g key={ly} transform={`translate(${lx} ${ly}) rotate(${g})`} stroke={m[3]} strokeWidth="1.8">
                  <path d="M4 2C-8 18 -26 22 -42 16C-34 2 -16 -6 4 2Z" transform="rotate(-24)" fill={u('r')} />
                  <path d="M4 -2C-8 -18 -26 -22 -42 -16C-34 -2 -16 6 4 -2Z" transform="rotate(24)" fill={u('m')} />
                </g>
              ))}
            </Par>
          )}
          {lugar === 2 && (
            <Par>
              {[
                [-24, 0.7, 178], [-8, 0.82, 160], [9, 0.94, 140], [26, 1.04, 118], [43, 1.12, 94],
              ].map(([g, k, ly]) => (
                <g key={g} transform={`translate(54 ${ly}) rotate(${g}) scale(${k})`}>
                  <path d="M10 -15C-26 -24 -66 -20 -100 -2C-68 14 -28 18 10 14Z" fill={u('m')} stroke={m[3]} strokeWidth="3" strokeLinejoin="round" />
                  <path d="M10 1C-28 4 -66 4 -96 -2C-66 14 -28 17 10 13Z" fill={m[2]} opacity="0.7" />
                </g>
              ))}
            </Par>
          )}
          {lugar === 3 && (
            <Par>
              {[
                [44, 196, -34, 0.8], [38, 146, -12, 1], [44, 84, 12, 1.16],
              ].map(([lx, ly, g, k]) => (
                <g key={ly} transform={`translate(${lx} ${ly}) rotate(${g}) scale(${k})`}>
                  <path d="M14 -20C-22 -18 -48 -32 -64 -62C-74 -14 -44 26 14 24Z" fill={u('m')} stroke={m[3]} strokeWidth="3" strokeLinejoin="round" />
                  <path d="M14 4C-22 6 -50 -14 -64 -56C-70 -14 -42 24 14 22Z" fill={m[2]} opacity="0.75" />
                </g>
              ))}
            </Par>
          )}
        </>
      )}

      {/* Corpo: aro largo, sulco, aro fino e esmalte */}
      <path d={ESCUDO} fill={u('m')} stroke={m[3]} strokeWidth={mini ? 0 : 5} strokeLinejoin="round" />
      {!mini && (
        <g clipPath={u('d')}>
          <path d="M120 0H240V260H120Z" fill={m[2]} opacity="0.32" />
          <path d={ESCUDO} fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="5" />
        </g>
      )}
      <path d={ESCUDO} transform={dentro(mini ? 0.84 : 0.87)} fill={m[3]} />
      {!mini && <path d={ESCUDO} transform={dentro(0.84)} fill={u('r')} />}
      <path d={ESCUDO} transform={dentro(mini ? 0.8 : 0.8)} fill={u('e')} />
      {!mini && (
        <g clipPath={u('c')}>
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d={`M120 130L${ponto(120, 130, 150, i * 30 + 7)}L${ponto(120, 130, 150, i * 30 + 21)}Z`} fill={luz} opacity="0.16" />
          ))}
          <path d={ESCUDO} transform={dentro(0.8)} fill="none" stroke="#000" strokeOpacity="0.45" strokeWidth="12" />
        </g>
      )}

      {simbolo}

      {!mini && (
        <>
          <g clipPath={u('c')}>
            <path d="M20 20H220V72C160 98 80 98 20 72Z" fill="#fff" opacity="0.1" />
          </g>
          {/* Rebites */}
          {[[46, 52], [194, 52], [44, 128], [196, 128], [120, 233]].map(([rx, ry]) => (
            <g key={`${rx}-${ry}`}>
              <circle cx={rx} cy={ry} r="5" fill={m[3]} />
              <circle cx={rx} cy={ry - 0.8} r="3.6" fill={m[0]} />
            </g>
          ))}
          {/* Topo: coroa, estrela ou presa */}
          {lugar === 1 ? (
            <g stroke={m[3]} strokeWidth="3.5" strokeLinejoin="round">
              <path d="M72 42 60 -8 92 12 120 -26 148 12 180 -8 168 42Q120 28 72 42Z" fill={u('m')} />
              <path d="M72 42Q120 28 168 42L165 56Q120 42 75 56Z" fill={u('r')} />
              {[[60, -8, 6], [120, -25, 7.5], [180, -8, 6]].map(([cx, cy, r]) => (
                <circle key={cx} cx={cx} cy={cy} r={r} fill={m[0]} strokeWidth="2.5" />
              ))}
              <path d="M120 2 130 15 120 28 110 15Z" fill="#ff4d12" strokeWidth="2.5" />
              <circle cx="88" cy="26" r="4.5" fill="#ff7a12" strokeWidth="2" />
              <circle cx="152" cy="26" r="4.5" fill="#ff7a12" strokeWidth="2" />
            </g>
          ) : lugar === 2 ? (
            <path d={estrela(120, 22, 27)} fill={u('m')} stroke={m[3]} strokeWidth="4" strokeLinejoin="round" />
          ) : (
            <path d="M120 -6 141 24 120 52 99 24Z" fill={u('f')} stroke={m[3]} strokeWidth="4" strokeLinejoin="round" />
          )}
          {Array.from({ length: nEstrelas }, (_, i) => (
            <path key={i} d={estrela(n1(120 + (i - (nEstrelas - 1) / 2) * 32), 262, 17)} fill={u('m')} stroke={m[3]} strokeWidth="3" strokeLinejoin="round" />
          ))}
        </>
      )}
    </svg>
  )
}
