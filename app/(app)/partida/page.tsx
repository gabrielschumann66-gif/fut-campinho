import Link from 'next/link'
import Avatar from '@/components/Avatar'
import { Coroa } from '@/components/Carta'
import { IconMais, IconSeta } from '@/components/icons'
import { getConfig, getContexto, temporadaAtual } from '@/lib/dados'
import { corHex, ddmm, diaSemana, hhmm, isAdmin, nomeExibicao, type Perfil } from '@/lib/util'
import CardAoVivo from './CardAoVivo'
import IniciarRodada from './IniciarRodada'
import RodadaControles from './RodadaControles'

export type Placar = {
  id: number
  numero: number
  cor_a: string
  cor_b: string
  status: 'ao_vivo' | 'encerrada'
  gols_a: number
  gols_b: number
  conferir: boolean
}

type Rodada = { id: number; numero: number; data: string; horario: string; local: string; status: string; temporada: number }

export default async function PartidaIndex({ searchParams }: { searchParams: Promise<{ rodada?: string }> }) {
  const { rodada: rodadaParam } = await searchParams
  const [{ supabase, perfil }, config] = await Promise.all([getContexto(), getConfig()])
  const admin = isAdmin(perfil.papel)
  const temporada = temporadaAtual()

  await supabase.rpc('garantir_rodada')
  const { data: todas } = await supabase.from('rodadas').select('*').order('data', { ascending: false }).limit(30)
  const rodadas = (todas ?? []) as Rodada[]
  const aberta = rodadas.find((r) => r.status === 'em_andamento') ?? [...rodadas].reverse().find((r) => r.status === 'agendada') ?? null
  const rodada = (rodadaParam ? rodadas.find((r) => r.id === Number(rodadaParam)) : null) ?? aberta ?? rodadas.find((r) => r.status === 'encerrada') ?? null
  const proximoNumero = Math.max(0, ...rodadas.filter((r) => r.temporada === temporada).map((r) => r.numero)) + 1

  const [{ data: partidas }, { data: presencas }, { data: todosJog }, { data: jogosPorRodada }, { data: craqueRodada }] = rodada
    ? await Promise.all([
        supabase.from('v_partida_placar').select('*').eq('rodada_id', rodada.id).order('numero', { ascending: false }),
        supabase.from('presencas').select('jogador_id, criado_em').eq('rodada_id', rodada.id).order('criado_em'),
        supabase.from('profiles').select('*').eq('ativo', true).order('nome'),
        // Quantos jogos cada rodada teve (para o trilho do topo)
        supabase.from('partidas').select('rodada_id').eq('status', 'encerrada').in('rodada_id', rodadas.map((r) => r.id)),
        supabase.from('v_craque_rodada').select('jogador_id, nome, avatar, pts').eq('rodada_id', rodada.id).maybeSingle(),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }, { data: null }]

  const lista = (partidas ?? []) as Placar[]
  const aoVivo = lista.find((p) => p.status === 'ao_vivo')
  const { data: relogio } = aoVivo
    ? await supabase.from('partidas').select('iniciada_em, pausada_em, pausa_ms').eq('id', aoVivo.id).maybeSingle()
    : { data: null }
  const nJogos: Record<number, number> = {}
  for (const p of (jogosPorRodada ?? []) as { rodada_id: number }[]) nJogos[p.rodada_id] = (nJogos[p.rodada_id] ?? 0) + 1
  const totalGols = lista.filter((p) => p.status === 'encerrada').reduce((t, p) => t + p.gols_a + p.gols_b, 0)
  const craque = craqueRodada as { jogador_id: string; nome: string; avatar: string | null; pts: number } | null
  const encerradas = lista.filter((p) => p.status === 'encerrada')
  const aConferir = encerradas.filter((p) => p.conferir).length
  const confirmadosIds = (presencas ?? []).map((p) => p.jogador_id as string)
  const jogadores = (todosJog ?? []) as Perfil[]
  // Só a última rodada finalizada pode ser reaberta, e só se nenhuma outra estiver em andamento
  const ultimaEncerrada = rodadas.find((r) => r.status === 'encerrada')
  const podeReabrir =
    rodada?.status === 'encerrada' && rodada.id === ultimaEncerrada?.id && !rodadas.some((r) => r.status === 'em_andamento')

  // Vitórias por time na rodada
  const vitorias: Record<string, number> = {}
  for (const p of encerradas) {
    if (p.conferir || p.gols_a === p.gols_b) continue
    const cor = p.gols_a > p.gols_b ? p.cor_a : p.cor_b
    vitorias[cor] = (vitorias[cor] ?? 0) + 1
  }

  return (
    <main className="screen">
      <div className="between" style={{ alignItems: 'flex-end' }}>
        <div className="col">
          <h1 className="title">JOGOS</h1>
          {rodada && (
            <span className="s13 mut">
              Rodada {rodada.numero} · {diaSemana(rodada.data)} {ddmm(rodada.data)} · {hhmm(rodada.horario)}
            </span>
          )}
        </div>
        {rodada && (
          <span className={`badge ${rodada.status === 'em_andamento' ? 'org' : rodada.status === 'agendada' ? 'yel' : ''}`}>
            {rodada.status === 'em_andamento' ? 'EM ANDAMENTO' : rodada.status === 'agendada' ? 'AGENDADA' : 'ENCERRADA'}
          </span>
        )}
      </div>

      {/* Rodadas a um toque: a de hoje primeiro, as passadas em seguida */}
      {rodadas.length > 1 && (
        <nav className="trilho" aria-label="Rodadas">
          {rodadas.map((r) => {
            const on = r.id === rodada?.id
            return (
              <Link key={r.id} href={`/partida?rodada=${r.id}`} className={`rod-card toque${on ? ' on' : ''}${r.status === 'em_andamento' ? ' viva' : ''}`} aria-current={on ? 'page' : undefined}>
                <span className="rod-r">R{r.numero}</span>
                <b>{r.status === 'em_andamento' ? 'Hoje' : ddmm(r.data)}</b>
                <span className="rod-st">
                  {r.status === 'em_andamento' ? (
                    <>
                      <span className="ao-vivo-dot" /> rolando
                    </>
                  ) : r.status === 'agendada' ? (
                    'agendada'
                  ) : (
                    `${nJogos[r.id] ?? 0} ${nJogos[r.id] === 1 ? 'jogo' : 'jogos'}`
                  )}
                </span>
              </Link>
            )
          })}
        </nav>
      )}

      {/* Ações do capitão/presidente */}
      {admin && !aberta && (
        <section className="card col gap-10" style={{ borderColor: 'var(--yel-line)' }}>
          <span className="bold">Dia de jogo?</span>
          <span className="s13 mut">Comece a rodada e registre cada jogo com o botão laranja.</span>
          <IniciarRodada agendadaId={null} proximoNumero={proximoNumero} temporada={temporada} horario={config.horario_padrao} local={config.local_padrao} />
        </section>
      )}
      {admin && aberta && aberta.id === rodada?.id && aberta.status === 'agendada' && (
        <IniciarRodada agendadaId={aberta.id} numeroAgendada={aberta.numero} quando={`${diaSemana(aberta.data)} ${ddmm(aberta.data)} às ${hhmm(aberta.horario)}`} proximoNumero={proximoNumero} temporada={temporada} horario={config.horario_padrao} local={config.local_padrao} />
      )}
      {admin && rodada?.status === 'em_andamento' && !aoVivo && (
        <Link href="/partida/nova" className="btn org full" style={{ height: 56, fontSize: 16 }}>
          <IconMais size={20} /> Registrar jogo {encerradas.length + 1}
        </Link>
      )}

      {aoVivo && (
        <CardAoVivo
          id={aoVivo.id}
          numero={aoVivo.numero}
          corA={aoVivo.cor_a}
          corB={aoVivo.cor_b}
          golsA={aoVivo.gols_a}
          golsB={aoVivo.gols_b}
          iniciadaEm={relogio?.iniciada_em ?? null}
          pausadaEm={relogio?.pausada_em ?? null}
          pausaMs={Number(relogio?.pausa_ms ?? 0)}
          admin={admin}
        />
      )}

      {/* Rodada que já acabou: o craque e os números dela */}
      {rodada?.status === 'encerrada' && craque && (
        <Link href={`/craque?rodada=${rodada.id}`} className="card craque-destaque col toque" style={{ gap: 14, padding: 14, color: 'var(--txt)' }}>
          <div className="row" style={{ gap: 12 }}>
            <Avatar id={craque.avatar} nome={craque.nome} size={46} borda="#f3d570" />
            <div className="col flex-1" style={{ gap: 2, minWidth: 0 }}>
              <span className="kicker ouro-txt row" style={{ gap: 5 }}>
                <Coroa size={13} cor="#f3d570" />
                Craque da rodada {rodada.numero}
              </span>
              <span className="cond ellipsis" style={{ fontSize: 24, lineHeight: 1 }}>{craque.nome.toUpperCase()}</span>
            </div>
            <span style={{ color: '#f3d570' }}><IconSeta /></span>
          </div>
          <div className="jg-nums">
            <span><b>{encerradas.length}</b> {encerradas.length === 1 ? 'jogo' : 'jogos'}</span>
            <span><b>{totalGols}</b> gols</span>
            <span><b>{craque.pts}</b> pts do craque</span>
          </div>
        </Link>
      )}

      {/* Finalizar fica logo no topo durante a rodada: no fim do dia é o que o presidente procura */}
      {admin && rodada?.status === 'em_andamento' && (
        <RodadaControles rodadaId={rodada.id} numero={rodada.numero} status="em_andamento" temAoVivo={!!aoVivo} jogos={lista.length} />
      )}

      {admin && aConferir > 0 && (
        <div className="card tight row" style={{ borderColor: 'var(--org)' }}>
          <span className="badge org">{aConferir}</span>
          <span className="s13 flex-1">
            {aConferir === 1 ? 'Um jogo está' : `${aConferir} jogos estão`} com os times a conferir. Abra o jogo e toque em <b>Corrigir</b>.
          </span>
        </div>
      )}

      {rodada ? (
        <section className="col gap-8">
          <h2 className="h2">JOGOS DA RODADA ({encerradas.length})</h2>
          {encerradas.length === 0 && <div className="vazio">Nenhum jogo encerrado ainda.</div>}
          {admin && encerradas.length > 0 && <span className="small mut">Alguém contestou um lance? Toque no jogo e em Editar lances.</span>}
          {encerradas.map((p) => {
            const venceu = p.conferir ? null : p.gols_a > p.gols_b ? 'A' : p.gols_b > p.gols_a ? 'B' : null
            return (
              <Link key={p.id} href={`/partida/${p.id}`} className="item">
                <span className="small mut" style={{ width: 46 }}>Jogo {p.numero}</span>
                <span className="row flex-1" style={{ gap: 8, justifyContent: 'center' }}>
                  <span style={{ width: 10, height: 10, borderRadius: 5, background: corHex(p.cor_a), boxShadow: '0 0 0 1px var(--dim)' }} />
                  <span className={venceu === 'A' ? 'bold yel' : 'bold'}>{p.cor_a}</span>
                  <span className="cond" style={{ fontSize: 22 }}>{p.gols_a} × {p.gols_b}</span>
                  <span className={venceu === 'B' ? 'bold yel' : 'bold'}>{p.cor_b}</span>
                  <span style={{ width: 10, height: 10, borderRadius: 5, background: corHex(p.cor_b), boxShadow: '0 0 0 1px var(--dim)' }} />
                </span>
                {p.conferir ? <span className="badge org">conferir</span> : <span className="mut"><IconSeta size={16} /></span>}
              </Link>
            )
          })}
          {Object.keys(vitorias).length > 0 && (
            <span className="small mut center">
              Vitórias: {Object.entries(vitorias).map(([c, n]) => `${c} ${n}`).join(' · ')}
            </span>
          )}
        </section>
      ) : (
        !admin && <div className="vazio">Nenhuma rodada ainda.</div>
      )}

      {admin && rodada && rodada.status !== 'em_andamento' && podeReabrir && (
        <RodadaControles
          rodadaId={rodada.id}
          numero={rodada.numero}
          status={rodada.status === 'em_andamento' ? 'em_andamento' : 'encerrada'}
          temAoVivo={!!aoVivo}
          jogos={lista.length}
        />
      )}

      {rodada && rodada.status !== 'encerrada' && (
        <section className="col gap-8">
          <h2 className="h2">CONFIRMADOS ({confirmadosIds.length})</h2>
          {confirmadosIds.length === 0 ? (
            <div className="vazio">Ninguém confirmou ainda.</div>
          ) : (
            <div className="chips">
              {confirmadosIds.map((id, i) => {
                const j = jogadores.find((x) => x.id === id)
                return (
                  <span key={id} className="chip" style={{ display: 'inline-flex', alignItems: 'center', color: 'var(--txt)' }}>
                    {i + 1}. {j ? nomeExibicao(j) : '—'}
                  </span>
                )
              })}
            </div>
          )}
        </section>
      )}

    </main>
  )
}
