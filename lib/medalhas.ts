import { ordenarRanking, type Stats } from '@/lib/util'

/** Medalhas do top 3 de cada temporada encerrada. Os apelidos ficam só aqui: mude o texto e o app todo acompanha. */
export type Lugar = 1 | 2 | 3
export const MEDALHAS: Record<Lugar, string> = { 1: 'Lenda', 2: 'Fenômeno', 3: 'Bom de Bola' }
export const LUGARES: Lugar[] = [1, 2, 3]

export type Conquista = { temporada: number; lugar: Lugar; jogador_id: string; numeros: Stats }
export type LinhaTemporada = Stats & { temporada: number }

/** Top 3 de cada temporada já encerrada, a partir da view v_ranking_temporada (mesmo desempate do ranking). */
export function conquistas(linhas: LinhaTemporada[], temporadaAtual: number): Conquista[] {
  const porTemporada = new Map<number, Stats[]>()
  for (const l of linhas) {
    if (l.temporada >= temporadaAtual) continue
    porTemporada.set(l.temporada, [...(porTemporada.get(l.temporada) ?? []), l])
  }
  return [...porTemporada]
    .flatMap(([temporada, l]) =>
      ordenarRanking(l).slice(0, 3).map((r, i) => ({ temporada, lugar: (i + 1) as Lugar, jogador_id: r.jogador_id, numeros: r })),
    )
    .sort((a, b) => b.temporada - a.temporada)
}
