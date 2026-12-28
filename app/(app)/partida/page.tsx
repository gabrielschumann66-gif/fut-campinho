import Link from 'next/link'
import { ComMedalha } from '@/components/MedalhaDoNome'
import Avatar from '@/components/Avatar'
import { Coroa } from '@/components/Carta'
import { IconLocal, IconMais, IconRelogio, IconSeta } from '@/components/icons'
import { getConfig, getContexto, temporadaAtual } from '@/lib/dados'
import { corHex, ddmm, diaSemana, hhmm, isAdmin, nomeExibicao, type Perfil } from '@/lib/util'
import CardAoVivo from './CardAoVivo'
import IniciarRodada from './IniciarRodada'
import RodadaControles from './RodadaControles'
import SemFutebol from './SemFutebol'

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

type Rodada = { id: number; numero: number | null; data: string; horario: string; local: string; status: string; temporada: number }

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
  const proximoNumero = Math.max(0, ...rodadas.filter((r) => r.temporada === temporada).map((r) => r.numero ?? 0)) + 1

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

  const livres = Math.max(0, config.vagas - confirmadosIds.length)

  return (
    <main className="screen" style={{ gap: 22 }}>
      <header className="between" style={{ alignItems: 'flex-end' }}>
        <h1 className="title">JOGOS</h1>
        <span className="small mut">Temporada {rodada?.temporada ?? temporada}</span>
      </header>

      {/* Rodadas a um toque: a de hoje primeiro, as passadas em seguida */}
      {rodadas.length > 1 && (
        <nav className="trilho" aria-label="Rodadas" style={{ marginTop: -10 }}>
          {rodadas.map((r) => {
            const on = r.id === rodada?.id
            return (
              <Link key={r.id} href={`/partida?rodada=${r.id}`} className={`rod-card toque${on ? ' on' : ''}${r.status === 'em_andamento' ? ' viva' : ''}`} aria-current={on ? 'page' : undefined}>
                <span className="rod-r">{r.numero ? `R${r.numero}` : '—'}</span>
                <b>{r.status === 'em_andamento' ? 'Hoje' : ddmm(r.data)}</b>
                <span className="rod-st">
                  {r.status === 'em_andamento' ? (
                    <>
                      <span className="ao-vivo-dot" /> rolando
                    </>
                  ) : r.status === 'sem_jogo' ? (
                    'sem jogo'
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

      {/* Sem rodada aberta: o capitão começa uma hoje */}
      {admin && !aberta && (
        <section className="card col gap-10" style={{ borderColor: 'var(--yel-line)' }}>
          <span className="bold">Dia de jogo?</span>
          <span className="s13 mut">Comece a rodada e registre cada jogo com o botão laranja.</span>
          <IniciarRodada agendadaId={null} proximoNumero={proximoNumero} temporada={temporada} horario={config.horario_padrao} local={config.local_padrao} />
        </section>
      )}

      {/* A rodada: quando, onde, quantos vão e a ação do capitão */}
      {rodada && (rodada.status === 'agendada' || rodada.status === 'em_andamento') && (
        <section className="card jg-rodada">
          <div className="between">
            <span className="pill">Rodada {rodada.numero}</span>
            {rodada.status === 'em_andamento' ? (
              <span className="badge org row" style={{ gap: 6 }}>
                <span className="ao-vivo-dot" />
                Em andamento
              </span>
            ) : (
              <span className="badge yel">Agendada</span>
            )}
          </div>
          <div className="col" style={{ gap: 10 }}>
            <span className="jg-data">
              {diaSemana(rodada.data)} · {ddmm(rodada.data)}
            </span>
            <div className="info-chips jg-chips">
              <span>
                <IconRelogio /> {hhmm(rodada.horario)}
              </span>
              {rodada.local && (
                <span>
                  <IconLocal /> {rodada.local}
                </span>
              )}
            </div>
          </div>
          <div className="jg-lotacao">
            <div className="between" style={{ alignItems: 'flex-end' }}>
              <span className="s13 mut">
                <b style={{ color: 'var(--txt)' }}>
                  {confirmadosIds.length} {confirmadosIds.length === 1 ? 'confirmado' : 'confirmados'}
                </b>
                {' · '}
                {livres === 0 ? 'lotado' : `${livres} ${livres === 1 ? 'vaga livre' : 'vagas livres'}`}
              </span>
              <span className="cond" style={{ fontSize: 26, lineHeight: 1 }}>
                {confirmadosIds.length}
                <span className="mut" style={{ fontSize: 16 }}>/{config.vagas}</span>
              </span>
            </div>
            <div className="barra" style={{ height: 8 }}>
              <div style={{ width: `${Math.min(100, (confirmadosIds.length / Math.max(1, config.vagas)) * 100)}%` }} />
            </div>
          </div>
          {admin && aberta && aberta.id === rodada.id && aberta.status === 'agendada' && (
            <>
              <IniciarRodada agendadaId={aberta.id} numeroAgendada={aberta.numero ?? undefined} quando={`${diaSemana(aberta.data)} ${ddmm(aberta.data)} às ${hhmm(aberta.horario)}`} proximoNumero={proximoNumero} temporada={temporada} horario={config.horario_padrao} local={config.local_padrao} />
              <SemFutebol rodadaId={aberta.id} quando={`${diaSemana(aberta.data).toLowerCase()} ${ddmm(aberta.data)}`} />
            </>
          )}
        </section>
      )}

      {/* Semana que não teve futebol */}
      {rodada?.status === 'sem_jogo' && (
        <section className="card col gap-10">
          <span className="kicker">{diaSemana(rodada.data)} · {ddmm(rodada.data)}</span>
          <span className="cond" style={{ fontSize: 24, lineHeight: 1 }}>SEM FUTEBOL NESTA SEMANA</span>
          <span className="s13 mut">Não conta como rodada: não entra no ranking e a numeração segue na semana seguinte.</span>
          {admin && rodada.id === rodadas.find((r) => r.status !== 'agendada')?.id && (
            <SemFutebol rodadaId={rodada.id} quando={`${diaSemana(rodada.data).toLowerCase()} ${ddmm(rodada.data)}`} desfazer />
          )}
        </section>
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
              <ComMedalha id={craque.jogador_id} tam={20}><span className="cond ellipsis" style={{ fontSize: 24, lineHeight: 1 }}>{craque.nome.toUpperCase()}</span></ComMedalha>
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
        <RodadaControles rodadaId={rodada.id} numero={rodada.numero ?? 0} status="em_andamento" temAoVivo={!!aoVivo} jogos={lista.length} />
      )}

      {admin && aConferir > 0 && (
        <div className="card tight row" style={{ borderColor: 'var(--org)' }}>
          <span className="badge org">{aConferir}</span>
          <span className="s13 flex-1">
            {aConferir === 1 ? 'Um jogo está' : `${aConferir} jogos estão`} com os times a conferir. Abra o jogo e toque em <b>Corrigir</b>.
          </span>
        </div>
      )}

      {/* Jogos: só aparecem quando existem */}
      {rodada && encerradas.length > 0 && (
        <section className="col gap-8">
          <div className="between">
            <h2 className="h2">{rodada.status === 'em_andamento' ? 'Jogos de hoje' : 'Jogos da rodada'}</h2>
            <span className="small mut">
              {encerradas.length} {encerradas.length === 1 ? 'encerrado' : 'encerrados'}
            </span>
          </div>
          {encerradas.map((p) => {
            const venceu = p.conferir ? null : p.gols_a > p.gols_b ? 'A' : p.gols_b > p.gols_a ? 'B' : null
            return (
              <Link key={p.id} href={`/partida/${p.id}`} className="item jg-jogo toque">
                <span className="jg-n">J{p.numero}</span>
                <span className={`jg-lado${venceu === 'A' ? ' ganhou' : ''}`}>
                  <span className="jg-cor" style={{ background: corHex(p.cor_a) }} />
                  <span className="ellipsis">{p.cor_a}</span>
                </span>
                <span className="cond jg-gols">
                  {p.gols_a} × {p.gols_b}
                </span>
                <span className={`jg-lado dir${venceu === 'B' ? ' ganhou' : ''}`}>
                  <span className="ellipsis">{p.cor_b}</span>
                  <span className="jg-cor" style={{ background: corHex(p.cor_b) }} />
                </span>
                {p.conferir && <span className="badge org">conferir</span>}
              </Link>
            )
          })}
          {Object.keys(vitorias).length > 0 && (
            <span className="small mut center">
              Vitórias: {Object.entries(vitorias).map(([c, n]) => `${c} ${n}`).join(' · ')}
            </span>
          )}
          {admin && <span className="small mut center">Alguém contestou um lance? Toque no jogo e em Editar lances.</span>}
        </section>
      )}
      {rodada?.status === 'encerrada' && encerradas.length === 0 && <div className="vazio">Nenhum jogo registrado nesta rodada.</div>}
      {!rodada && !admin && <div className="vazio">Nenhuma rodada ainda.</div>}

      {admin && rodada && rodada.status !== 'em_andamento' && podeReabrir && (
        <RodadaControles rodadaId={rodada.id} numero={rodada.numero ?? 0} status="encerrada" temAoVivo={!!aoVivo} jogos={lista.length} />
      )}

      {/* Quem vai: com foto, na ordem de confirmação */}
      {rodada && (rodada.status === 'agendada' || rodada.status === 'em_andamento') && (
        <section className="col gap-10">
          <div className="between">
            <h2 className="h2">Quem vai</h2>
            {confirmadosIds.length > 0 && <span className="small mut">ordem de confirmação</span>}
          </div>
          {confirmadosIds.length === 0 && <span className="s13 mut">Ninguém confirmou ainda. Seja o primeiro no Início.</span>}
          <div className="jg-grade">
            {confirmadosIds.map((id, i) => {
              const j = jogadores.find((x) => x.id === id)
              const nome = j ? nomeExibicao(j) : '—'
              return (
                <div key={id} className="jg-pessoa">
                  <span className="jg-foto">
                    <Avatar id={j?.avatar ?? null} nome={nome} size={52} />
                    <span className="jg-ordem">{i + 1}</span>
                  </span>
                  <ComMedalha id={id} tam={14}><span className="ellipsis">{nome}</span></ComMedalha>
                </div>
              )
            })}
            {livres > 0 && (
              <div className="jg-pessoa vaga">
                <span className="jg-foto vazia">+{livres}</span>
                <span>{livres === 1 ? 'vaga' : 'vagas'}</span>
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  )
}
