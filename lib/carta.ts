import type { Nivel } from '@/lib/util'

/** Cores metálicas de cada nível. O ouro é a carta premium (mais volume, raios e moldura dupla). */
export const METAL: Record<Nivel, { a: string; b: string; c: string; d?: string; base: string; fg: string; linha: string; premium?: boolean }> = {
  bronze: { a: '#f3c8a2', b: '#cf8a55', c: '#8d532e', base: '#bf7a47', fg: '#371b08', linha: 'rgba(55,27,8,.3)' },
  prata: { a: '#ffffff', b: '#dadada', c: '#a6a6a6', base: '#cdcdcd', fg: '#2a2a2a', linha: 'rgba(0,0,0,.2)' },
  ouro: { a: '#fff7c9', b: '#f3d570', c: '#b8861f', d: '#7a560c', base: '#d9ad3f', fg: '#2c1f03', linha: 'rgba(44,31,3,.3)', premium: true },
}

/** Escudo da carta (coordenadas 260×370) */
export const FORMA =
  'M16 34 C44 34 62 24 76 10 C92 4 112 6 130 6 C148 6 168 4 184 10 C198 24 216 34 244 34 L244 286 C244 304 232 312 214 318 C178 330 152 340 130 364 C108 340 82 330 46 318 C28 312 16 304 16 286 Z'
export const DENTRO = (s: number) => `translate(130 185) scale(${s}) translate(-130 -185)`
