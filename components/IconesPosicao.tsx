/** Ícones das posições (traço, 24×24). Mesmo estilo dos ícones do app. */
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

/** Goleiro: luva */
const Gol = ({ size = 20, stroke = 2 }: P) => (
  <svg {...base(size, stroke)}>
    <path d="M7 21v-3.5L4.2 13a1.6 1.6 0 0 1 2.6-1.8L8.5 13V5.5a1.5 1.5 0 0 1 3 0V11V4a1.5 1.5 0 0 1 3 0v7V5.5a1.5 1.5 0 0 1 3 0V12a1.5 1.5 0 0 1 3 0v3a6 6 0 0 1-3 5.2V21" />
    <path d="M7 18h10.5" />
  </svg>
)
/** Zagueiro: escudo */
const Zag = ({ size = 20, stroke = 2 }: P) => (
  <svg {...base(size, stroke)}>
    <path d="M12 3 5 5.8v5.4c0 4.4 3 8 7 9.8 4-1.8 7-5.4 7-9.8V5.8Z" />
    <path d="M12 7.5v9" />
  </svg>
)
/** Lateral: corre pela linha */
const Lat = ({ size = 20, stroke = 2 }: P) => (
  <svg {...base(size, stroke)}>
    <path d="M5 3v18" strokeDasharray="2 3" />
    <path d="M11 19V6m0 0-3.5 3.5M11 6l3.5 3.5" />
    <path d="M18 13v-2" />
  </svg>
)
/** Volante: recupera e distribui */
const Vol = ({ size = 20, stroke = 2 }: P) => (
  <svg {...base(size, stroke)}>
    <circle cx="12" cy="12" r="2.5" />
    <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
    <path d="m10 5 2-2 2 2M10 19l2 2 2-2M5 10l-2 2 2 2M19 10l2 2-2 2" />
  </svg>
)
/** Meia: visão de jogo */
const Mei = ({ size = 20, stroke = 2 }: P) => (
  <svg {...base(size, stroke)}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="m15.5 8.5-2 5-5 2 2-5Z" />
  </svg>
)
/** Atacante: bola na rede */
const Ata = ({ size = 20, stroke = 2 }: P) => (
  <svg {...base(size, stroke)}>
    <path d="M3 20V6h18v14" />
    <path d="M7 6v4M12 6v4M17 6v4M3 10h18" strokeOpacity={0.45} />
    <circle cx="12" cy="16" r="3" />
  </svg>
)

export const ICONE_POSICAO: Record<string, (p: P) => React.JSX.Element> = { GOL: Gol, ZAG: Zag, LAT: Lat, VOL: Vol, MEI: Mei, ATA: Ata }
export const NOME_POSICAO: Record<string, string> = {
  GOL: 'Goleiro',
  ZAG: 'Zagueiro',
  LAT: 'Lateral',
  VOL: 'Volante',
  MEI: 'Meia',
  ATA: 'Atacante',
}

export function IconePosicao({ pos, size = 20, stroke = 2 }: { pos: string } & P) {
  const I = ICONE_POSICAO[pos]
  return I ? <I size={size} stroke={stroke} /> : null
}
