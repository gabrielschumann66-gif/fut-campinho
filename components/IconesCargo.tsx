/** Ícones dos cargos do grupo (traço, 24×24). */
type P = { size?: number; stroke?: number }

const base = (size: number, stroke: number) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: stroke,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
})

/** Jogador: camisa */
const Jogador = ({ size = 14, stroke = 2.2 }: P) => (
  <svg {...base(size, stroke)}>
    <path d="M8.5 3 4 5.5 2.5 10l3 1.2V21h13v-9.8l3-1.2L20 5.5 15.5 3a3.5 3.5 0 0 1-7 0Z" />
  </svg>
)
/** Capitão: braçadeira com C */
const Capitao = ({ size = 14, stroke = 2.2 }: P) => (
  <svg {...base(size, stroke)}>
    <rect x="3" y="6" width="18" height="12" rx="3" />
    <path d="M14.5 9.6a3 3 0 1 0 0 4.8" />
  </svg>
)
/** Financeiro: moeda */
const Financeiro = ({ size = 14, stroke = 2.2 }: P) => (
  <svg {...base(size, stroke)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M14.8 9.2c-.5-.9-1.6-1.4-2.8-1.4-1.6 0-2.8.8-2.8 2.1 0 2.9 5.8 1.4 5.8 4.3 0 1.3-1.3 2.1-3 2.1-1.3 0-2.4-.6-2.9-1.5M12 6v1.8M12 16.3V18" />
  </svg>
)
/** Presidente: selo com estrela */
const Presidente = ({ size = 14, stroke = 2.2 }: P) => (
  <svg {...base(size, stroke)}>
    <path d="m12 2.5 2.2 1.6 2.7-.1.8 2.6 2.2 1.6-.9 2.6.9 2.6-2.2 1.6-.8 2.6-2.7-.1L12 21.5l-2.2-1.6-2.7.1-.8-2.6L4.1 15.8l.9-2.6-.9-2.6 2.2-1.6.8-2.6 2.7.1Z" />
    <path d="m12 8.3 1.1 2.3 2.5.3-1.8 1.7.5 2.5-2.3-1.2-2.3 1.2.5-2.5-1.8-1.7 2.5-.3Z" />
  </svg>
)

const ICONES: Record<string, (p: P) => React.JSX.Element> = { jogador: Jogador, capitao: Capitao, financeiro: Financeiro, presidente: Presidente }

export function IconeCargo({ papel, size, stroke }: { papel: string } & P) {
  const I = ICONES[papel] ?? Jogador
  return <I size={size} stroke={stroke} />
}
