import { getContexto, temporadaAtual } from '@/lib/dados'
import { ddmm, ordenarRanking, type Stats } from '@/lib/util'
import { conquistas } from '@/lib/medalhas'
import { diasParaFim, fimDaTemporada } from '@/lib/temporada'
import RankingView from './RankingView'

export default async function Ranking() {
  const { supabase, perfil } = await getContexto()
  const temporada = temporadaAtual()

  const [{ data: temp }, { data: ultima }, { count: rodadasEncerradas }] = await Promise.all([
    supabase.from('v_ranking_temporada').select('*'),
    supabase
      .from('rodadas')
      .select('id, numero, data')
      .eq('status', 'encerrada')
      .order('data', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from('rodadas').select('id', { count: 'exact', head: true }).eq('temporada', temporada).eq('status', 'encerrada'),
  ])

  const linhas = (temp ?? []) as (Stats & { temporada: number })[]
  // Quem ganhou medalha na temporada passada usa ela ao lado do nome durante esta
  const medalhas = Object.fromEntries(
    conquistas(linhas, temporada).filter((c) => c.temporada === temporada - 1).map((c) => [c.jogador_id, c.lugar]),
  )

  let dia: Stats[] = []
  if (ultima) {
    const { data } = await supabase.from('v_stats_rodada').select('*').eq('rodada_id', ultima.id)
    dia = (data ?? []) as Stats[]
  }

  return (
    <RankingView
      meuId={perfil.id}
      temporada={ordenarRanking(linhas.filter((l) => l.temporada === temporada))}
      dia={ordenarRanking(dia)}
      medalhas={medalhas}
      dias={diasParaFim(temporada)}
      zeraEm={ddmm(fimDaTemporada(temporada))}
      subTemporada={`Temporada ${temporada} · ${rodadasEncerradas ?? 0} ${rodadasEncerradas === 1 ? 'rodada' : 'rodadas'}`}
      subDia={ultima ? `Rodada ${ultima.numero} · ${ddmm(ultima.data)}` : 'Nenhuma rodada encerrada'}
    />
  )
}
