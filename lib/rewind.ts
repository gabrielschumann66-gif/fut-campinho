import { createClient } from '@/lib/supabase/client'
import { ordenarRanking, type Stats } from '@/lib/util'

export type RodadaStats = Stats & { rodada_id: number; numero: number; data: string }
export type Rewind = {
  numeros: Stats
  posicao: number
  jogadores: number
  rodadas: RodadaStats[]
  /** Com quem mais fez gol junto: soma dos passes de um para o outro */
  dupla: { nome: string; avatar?: string | null; juntos: number; deu: number; recebeu: number } | null
}

/** Resumo da temporada de um jogador. Só lê dados que já existem; null para quem não jogou. */
export async function buscarRewind(jogadorId: string, temporada: number): Promise<Rewind | null> {
  const supabase = createClient()
  const [ranking, porRodada, gols] = await Promise.all([
    supabase.from('v_ranking_temporada').select('*').eq('temporada', temporada),
    supabase.from('v_stats_rodada').select('*').eq('temporada', temporada).eq('jogador_id', jogadorId).order('data'),
    supabase
      .from('gols')
      .select('autor_id, assist_id, partidas!inner(rodadas!inner(temporada))')
      .eq('partidas.rodadas.temporada', temporada)
      .or(`autor_id.eq.${jogadorId},assist_id.eq.${jogadorId}`),
  ])
  if (ranking.error || porRodada.error || gols.error) return null
  const lista = ordenarRanking((ranking.data ?? []) as Stats[])
  const pos = lista.findIndex((r) => r.jogador_id === jogadorId)
  if (pos < 0 || !lista[pos].jogos) return null

  const pares = new Map<string, { deu: number; recebeu: number }>()
  for (const g of (gols.data ?? []) as unknown as { autor_id: string | null; assist_id: string | null }[]) {
    const fiz = g.autor_id === jogadorId
    const outro = fiz ? g.assist_id : g.assist_id === jogadorId ? g.autor_id : null
    if (!outro) continue
    const p = pares.get(outro) ?? { deu: 0, recebeu: 0 }
    if (fiz) p.recebeu++
    else p.deu++
    pares.set(outro, p)
  }
  const melhor = [...pares].sort((a, b) => b[1].deu + b[1].recebeu - (a[1].deu + a[1].recebeu))[0]
  const par = melhor && lista.find((r) => r.jogador_id === melhor[0])
  return {
    numeros: lista[pos],
    posicao: pos + 1,
    jogadores: lista.length,
    rodadas: (porRodada.data ?? []) as RodadaStats[],
    dupla: par ? { nome: par.nome, avatar: par.avatar, juntos: melhor[1].deu + melhor[1].recebeu, ...melhor[1] } : null,
  }
}
