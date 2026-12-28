import { useId } from 'react'
import { MEDALHAS, type Lugar } from '@/lib/medalhas'

const METAL: Record<Lugar, [string, string, string]> = {
  1: ['#fff7c9', '#e9c862', '#9a6d12'],
  2: ['#ffffff', '#cfd2d6', '#80858c'],
  3: ['#f8d3b3', '#c97f4b', '#74401f'],
}

const SIMBOLO: Record<Lugar, React.ReactNode> = {
  // Coroa
  1: <path d="M27 38 39 47 50 28l11 19 12-9-5 27H32Z M33 69h34v6H33Z" />,
  // Raio
  2: <path d="M56 24 31 57h15l-5 25 28-36H53Z" />,
  // Chapéu de bruxo
  3: <path d="M53 25c5 1 9 5 11 9l-7-1 9 31H34ZM24 70c0-4 9-3 26-3s26-1 26 3-12 8-26 8-26-4-26-8Z" />,
}

/** Escudo de clube com o símbolo da medalha. As estrelas em cima contam quantas vezes o jogador ganhou. */
export default function Medalha({ lugar, size = 20, vezes = 0, apagada = false }: { lugar: Lugar; size?: number; vezes?: number; apagada?: boolean }) {
  const g = `md${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const [a, b, c] = apagada ? (['#3a3a36', '#2c2c29', '#1d1d1b'] as const) : METAL[lugar]
  const estrelas = Math.min(5, vezes)
  const topo = estrelas ? 20 : 0
  const alt = 112 + topo
  return (
    <svg width={size} height={(size * alt) / 100} viewBox={`0 ${-topo} 100 ${alt}`} role="img" aria-label={`Medalha ${MEDALHAS[lugar]}${apagada ? ' (ainda não conquistada)' : ''}`} style={{ flexShrink: 0, display: 'block' }}>
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="0.7" y2="1">
          <stop stopColor={a} />
          <stop offset="0.45" stopColor={b} />
          <stop offset="1" stopColor={c} />
        </linearGradient>
      </defs>
      <path d="M50 2C62 9 78 12 94 11v46c0 27-19 43-44 53C25 100 6 84 6 57V11C22 12 38 9 50 2Z" fill={`url(#${g})`} />
      <path d="M50 10c11 6 24 8 37 8v39c0 22-15 36-37 45-22-9-37-23-37-45V18c13 0 26-2 37-8Z" fill="#11110f" />
      <g fill={`url(#${g})`}>{SIMBOLO[lugar]}</g>
      {Array.from({ length: estrelas }, (_, i) => (
        <path key={i} transform={`translate(${50 + (i - (estrelas - 1) / 2) * 18 - 8} -19)`} d="m8 0 2.4 5 5.6.7-4.1 3.8 1.1 5.5L8 12.3 3 15l1.1-5.5L0 5.7 5.6 5Z" fill={b} />
      ))}
    </svg>
  )
}
