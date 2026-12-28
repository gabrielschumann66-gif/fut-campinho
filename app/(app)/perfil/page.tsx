import Link from 'next/link'
import AtivarAvisos from '@/components/AtivarAvisos'
import Carta, { Coroa } from '@/components/Carta'
import { IconAssist, IconBola, IconEstrela, IconLivro, IconSeta, IconTrofeu, IconVoltar } from '@/components/icons'
import { IconePosicao } from '@/components/IconesPosicao'
import { getConfig, getContexto, temporadaAtual } from '@/lib/dados'
import Medalha from '@/components/Medalha'
import { conquistas, LUGARES, MEDALHAS } from '@/lib/medalhas'
import { logoDe } from '@/lib/config'
import {
  fmt1,
  nivelOverall,
  nomeExibicao,
  ordenarRanking,
  primeiroNome,
  overall,
  PONTOS,
  pontosResultado,
  type Perfil,
  type Stats,
} from '@/lib/util'
import Desempenho from './Desempenho'
import EditarPerfil, { BotaoEditarPerfil } from './EditarPerfil'

type Lance = { chave: string; ordem: number; sigla: string; titulo: string; sub: string; pts: string; bg: string; fg: string }

const IconIgual = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
    <path d="M6 9h12M6 15h12" />
  </svg>
)
const IconQueda = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 7l6 6 4-4 8 8M21 11v6h-6" />
  </svg>
)
const IconRaio = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M13 3 5 13.5h6L10 21l8-10.5h-6Z" />
  </svg>
)

/** Ícone de cada tipo de lance (os outros continuam com a sigla) */
const ICONE_LANCE: Record<string, React.ReactNode> = {
  GOL: <IconBola size={18} />,
  AST: <IconAssist size={18} />,
  DEF: <IconePosicao pos="ZAG" size={18} />,
  DG: <IconePosicao pos="GOL" size={18} />,
  TRV: (
    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 20V5h16v15" />
      <circle cx="17" cy="17" r="2.2" />
    </svg>
  ),
}

/** Anel de progresso */
function Anel({ pct, cor, valor, rotulo }: { pct: number; cor: string; valor: string; rotulo: string }) {
  const r = 26
  const c = 2 * Math.PI * r
  return (
    <div className="pf-anel">
      <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--line)" strokeWidth="6" />
        {pct > 0 && (
          <circle cx="32" cy="32" r={r} fill="none" stroke={cor} strokeWidth="6" strokeLinecap="round" strokeDasharray={`${(c * Math.min(100, pct)) / 100} ${c}`} transform="rotate(-90 32 32)" />
        )}
      </svg>
      <b>{valor}</b>
      <span>{rotulo}</span>
    </div>
  )
}

export default async function PerfilPage({ searchParams }: { searchParams: Promise<{ id?: string; senha?: string }> }) {
  const { id, senha } = await searchParams
  const [{ supabase, perfil: eu }, config] = await Promise.all([getContexto(), getConfig()])
  const logo = logoDe(config)
  const alvoId = id ?? eu.id
  const souEu = alvoId === eu.id
  const temporada = temporadaAtual()

  const [{ data: alvo }, { data: ranking }, { data: porRodada }, { data: titulos }, { count: encerradasTemp }] = await Promise.all([
    souEu ? Promise.resolve({ data: eu }) : supabase.from('profiles').select('*').eq('id', alvoId).maybeSingle(),
    supabase.from('v_ranking_temporada').select('*'),
    supabase.from('v_stats_rodada').select('*').eq('jogador_id', alvoId).eq('temporada', temporada).order('data'),
    supabase.from('v_craque_rodada').select('numero, data').eq('jogador_id', alvoId).order('data', { ascending: false }),
    supabase.from('rodadas').select('id', { count: 'exact', head: true }).eq('temporada', temporada).eq('status', 'encerrada'),
  ])

  if (!alvo) {
    return (
      <main className="screen">
        <div className="vazio">Jogador não encontrado.</div>
      </main>
    )
  }
  const jogador = alvo as Perfil
  const nome = nomeExibicao(jogador)

  const linhas = (ranking ?? []) as (Stats & { temporada: number })[]
  const lista = ordenarRanking(linhas.filter((l) => l.temporada === temporada))
  const minhas = conquistas(linhas, temporada).filter((c) => c.jogador_id === alvoId)
  const pos = lista.findIndex((r) => r.jogador_id === alvoId)
  const st = pos >= 0 ? lista[pos] : null
  const lider = lista[0]

  const rodadas = (porRodada ?? []) as (Stats & { numero: number; rodada_status: string })[]
  const encerradas = rodadas.filter((r) => r.rodada_status === 'encerrada')
  const n = encerradas.length
  const media = n ? encerradas.reduce((s, r) => s + r.pts, 0) / n : 0
  const ovr = overall(media)
  const nivel = nivelOverall(ovr)
  const proxNivel = nivel === 'bronze' ? { nome: 'PRATA', alvo: 75 } : nivel === 'prata' ? { nome: 'OURO', alvo: 83 } : null
  const jogos = st ? st.v + st.e + st.d : 0
  const ultimas = rodadas.slice(-8)

  // Últimos lances
  const [{ data: gols }, { data: participacoes }, { data: defesas }, { data: infracoes }] = await Promise.all([
    supabase
      .from('gols')
      .select('id, partida_id, lado, autor_id, assist_id, autor:profiles!gols_autor_id_fkey(nome, apelido), assist:profiles!gols_assist_id_fkey(nome, apelido), partidas(numero, cor_a, cor_b, rodadas(numero))')
      .or(`autor_id.eq.${alvoId},assist_id.eq.${alvoId}`)
      .order('id', { ascending: false })
      .limit(8),
    supabase.from('partida_jogadores').select('partida_id, lado').eq('jogador_id', alvoId).order('partida_id', { ascending: false }).limit(8),
    supabase.from('defesas').select('id, partida_id, tipo, partidas(numero, rodadas(numero))').eq('jogador_id', alvoId).order('id', { ascending: false }).limit(8),
    supabase.from('infracoes').select('id, partida_id, tipo, partidas(numero, rodadas(numero))').eq('jogador_id', alvoId).order('id', { ascending: false }).limit(8),
  ])
  const idsPartidas = (participacoes ?? []).map((p) => p.partida_id)
  const { data: placares } = idsPartidas.length
    ? await supabase.from('v_partida_placar').select('*, rodadas(numero, data)').in('id', idsPartidas).eq('status', 'encerrada')
    : { data: [] as never[] }

  type Nome = { nome: string; apelido: string | null } | null
  const nm = (x: Nome) => (x ? nomeExibicao(x) : '?')
  const lances: Lance[] = []
  for (const g of (gols ?? []) as unknown as {
    id: number
    partida_id: number
    lado: 'A' | 'B'
    autor_id: string
    autor: Nome
    assist: Nome
    partidas: { numero: number; cor_a: string; cor_b: string; rodadas: { numero: number } | null } | null
  }[]) {
    const pt = g.partidas
    const adv = pt ? (g.lado === 'A' ? pt.cor_b : pt.cor_a) : ''
    const ctx = pt ? `R${pt.rodadas?.numero ?? '?'} · Jogo ${pt.numero}` : ''
    if (g.autor_id === alvoId) {
      lances.push({
        chave: `g${g.id}`, ordem: g.partida_id * 10 + 2, sigla: 'GOL', titulo: `Gol contra o ${adv}`,
        sub: `${ctx} · ${g.assist ? `assist. de ${nm(g.assist)}` : 'sem assistência'}`, pts: `+${PONTOS.gol}`, bg: '#FDE819', fg: '#0B0B0A',
      })
    } else {
      lances.push({
        chave: `a${g.id}`, ordem: g.partida_id * 10 + 1, sigla: 'AST', titulo: `Assistência para ${nm(g.autor)}`,
        sub: ctx, pts: `+${PONTOS.assist}`, bg: '#2A2A27', fg: '#FDE819',
      })
    }
  }
  for (const pl of (placares ?? []) as {
    id: number; numero: number; cor_a: string; cor_b: string; gols_a: number; gols_b: number; rodadas: { numero: number; data: string } | null
  }[]) {
    const lado = participacoes?.find((p) => p.partida_id === pl.id)?.lado
    const meu = lado === 'A' ? pl.gols_a : pl.gols_b
    const deles = lado === 'A' ? pl.gols_b : pl.gols_a
    const minhaCor = lado === 'A' ? pl.cor_a : pl.cor_b
    const outra = lado === 'A' ? pl.cor_b : pl.cor_a
    const r = meu > deles ? 'V' : meu === deles ? 'E' : 'D'
    lances.push({
      chave: `p${pl.id}`, ordem: pl.id * 10 + 3, sigla: r,
      titulo: `${r === 'V' ? 'Vitória' : r === 'E' ? 'Empate' : 'Derrota'} · ${minhaCor} ${meu} × ${deles} ${outra}`,
      sub: `R${pl.rodadas?.numero ?? '?'} · Jogo ${pl.numero}`,
      pts: r === 'D' ? '0' : `+${pontosResultado(r, pl.rodadas?.data)}`,
      bg: r === 'V' ? '#FD6201' : '#2A2A27', fg: r === 'V' ? '#0B0B0A' : r === 'E' ? '#F5F5F0' : '#A3A39B',
    })
  }
  for (const d of (defesas ?? []) as unknown as { id: number; partida_id: number; tipo: 'acao' | 'goleiro' | 'trave'; partidas: { numero: number; rodadas: { numero: number } | null } | null }[]) {
    lances.push({
      chave: `d${d.id}`, ordem: d.partida_id * 10 + 1, sigla: d.tipo === 'goleiro' ? 'DG' : d.tipo === 'trave' ? 'TRV' : 'DEF', titulo: d.tipo === 'goleiro' ? 'Defesa de goleiro' : d.tipo === 'trave' ? 'Bola na trave' : 'Ação de defesa',
      sub: d.partidas ? `R${d.partidas.rodadas?.numero ?? '?'} · Jogo ${d.partidas.numero}` : '', pts: `+${d.tipo === 'goleiro' ? PONTOS.goleiro : d.tipo === 'trave' ? PONTOS.trave : PONTOS.defesa}`, bg: d.tipo === 'trave' ? '#C9CCD1' : '#22A355', fg: '#0B0B0A',
    })
  }
  for (const x of (infracoes ?? []) as unknown as {
    id: number; partida_id: number; tipo: 'sebo' | 'mao'; partidas: { numero: number; rodadas: { numero: number } | null } | null
  }[]) {
    lances.push({
      chave: `i${x.id}`, ordem: x.partida_id * 10, sigla: x.tipo === 'mao' ? 'MÃO' : 'SEB',
      titulo: x.tipo === 'mao' ? 'Mão proposital' : 'Ação de sebo',
      sub: x.partidas ? `R${x.partidas.rodadas?.numero ?? '?'} · Jogo ${x.partidas.numero}` : '',
      pts: `−${Math.abs(PONTOS[x.tipo])}`, bg: '#D93636', fg: '#FFFFFF',
    })
  }
  lances.sort((a, b) => b.ordem - a.ordem)

  const presenca = encerradasTemp ? Math.round((n / encerradasTemp) * 100) : 0
  const barras = [
    { k: 'Vitórias', v: jogos ? `${Math.round((st!.v / jogos) * 100)}%` : '—', pct: jogos ? (st!.v / jogos) * 100 : 0, cor: 'var(--yel)' },
    { k: 'Gols/rod.', v: n ? fmt1((st?.gols ?? 0) / n) : '—', pct: n ? Math.min(100, ((st?.gols ?? 0) / n / 3) * 100) : 0, cor: 'var(--yel)' },
    { k: 'Assist./rod.', v: n ? fmt1((st?.assist ?? 0) / n) : '—', pct: n ? Math.min(100, ((st?.assist ?? 0) / n / 3) * 100) : 0, cor: 'var(--yel)' },
    { k: 'Presença', v: encerradasTemp ? `${presenca}%` : '—', pct: presenca, cor: 'var(--org)' },
  ]

  return (
    <main className="screen" style={{ gap: 22 }}>
      <div className="between">
        {!souEu ? (
          <Link href="/ranking" className="icon-btn" aria-label="Voltar">
            <IconVoltar />
          </Link>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="" width={44} height={44} style={{ objectFit: 'contain' }} />
        )}
        <div className="col" style={{ alignItems: 'center' }}>
          <span className="kicker">{souEu ? 'Meu perfil' : `Temporada ${temporada}`}</span>
          <span className="cond" style={{ fontSize: 20 }}>{souEu ? `Temporada ${temporada}` : `${n} rodadas`}</span>
        </div>
        {souEu ? <EditarPerfil perfil={jogador} abrirSenha={senha === '1'} /> : <span style={{ width: 44 }} />}
      </div>

      <div style={{ position: 'relative' }} className="col">
        <span
          className="nome-fundo"
          aria-hidden="true"
          style={{ fontSize: Math.max(90, Math.min(230, Math.round(560 / Math.max(3, primeiroNome(nome).length)))) }}
        >
          {primeiroNome(nome)}
        </span>
        <Carta
          largura={240}
          avatar={jogador.avatar}
          logo={logo}
          nivel={nivel}
          ovr={ovr}
          posicao={jogador.posicao}
          nome={nome}
          mvp={titulos?.length ?? 0}
          stats={[
            { k: 'GOL', v: st?.gols ?? 0 },
            { k: 'AST', v: st?.assist ?? 0 },
            { k: 'VIT', v: st?.v ?? 0 },
            { k: 'DEF', v: (st?.defesas ?? 0) + (st?.defesas_gol ?? 0) },
            { k: 'PTS', v: st?.pts ?? 0 },
            { k: 'JOG', v: jogos },
          ]}
          versoTitulo={proxNivel ? 'PRÓXIMO NÍVEL' : 'NÍVEL MÁXIMO'}
          verso={
            <>
              <span style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.35 }}>
                {proxNivel
                  ? `Faltam ${proxNivel.alvo - ovr} pontos de overall para a carta virar ${proxNivel.nome}.`
                  : 'Carta OURO. Mantenha a média para continuar no topo.'}
              </span>
              <div style={{ height: 10, borderRadius: 5, background: 'rgba(0,0,0,0.15)', overflow: 'hidden' }}>
                <div style={{ height: 10, width: `${proxNivel ? Math.round((ovr / proxNivel.alvo) * 100) : 100}%`, background: 'currentColor', borderRadius: 5 }} />
              </div>
              <div className="between" style={{ borderBottom: '1px solid rgba(0,0,0,.18)', paddingBottom: 6, marginTop: 4 }}><span style={{ fontSize: 13, fontWeight: 600 }}>Bronze</span><b>até 74</b></div>
              <div className="between" style={{ borderBottom: '1px solid rgba(0,0,0,.18)', paddingBottom: 6 }}><span style={{ fontSize: 13, fontWeight: 600 }}>Prata</span><b>75 a 82</b></div>
              <div className="between"><span style={{ fontSize: 13, fontWeight: 600 }}>Ouro</span><b>83+</b></div>
            </>
          }
        />
      </div>

      {souEu && <BotaoEditarPerfil perfil={jogador} />}

      {/* Destaques: posição no ranking e títulos de craque */}
      <section className="pf-destaques">
        <Link href="/ranking" className={`pf-dest toque${pos === 0 ? ' topo' : ''}`}>
          <span className="pf-dest-k">
            <IconTrofeu size={14} />
            Ranking
            <span className="pf-dest-seta"><IconSeta size={14} /></span>
          </span>
          <span className="pf-dest-num">
            {pos >= 0 ? pos + 1 : '—'}
            {pos >= 0 && <sup>º</sup>}
          </span>
          {lista.length > 0 && <span className="pf-dest-meta">entre {lista.length} jogadores</span>}
          <span className="pf-dest-sub">
            {pos === 0 ? 'Líder da temporada' : lider && st ? `${lider.pts - st.pts} pts atrás do líder` : 'Sem pontos ainda'}
          </span>
        </Link>
        <div className={`pf-dest ouro${(titulos?.length ?? 0) ? '' : ' apagado'}`}>
          <span className="pf-dest-k">
            <Coroa size={14} />
            Craque
          </span>
          <span className="pf-dest-num">
            {(titulos?.length ?? 0)}
            <small>{(titulos?.length ?? 0) === 1 ? 'vez' : 'vezes'}</small>
          </span>
          <span className="pf-coroas" aria-hidden="true">
            {Array.from({ length: Math.min(8, Math.max(3, (titulos?.length ?? 0))) }, (_, i) => (
              <span key={i} className={i < (titulos?.length ?? 0) ? 'on' : ''}>
                <Coroa size={14} />
              </span>
            ))}
          </span>
          <span className="pf-dest-sub">{titulos?.[0] ? `Último título: rodada ${titulos[0].numero}` : 'O primeiro vem aí'}</span>
        </div>
      </section>

      {/* Medalhas do top 3 das temporadas encerradas */}
      <section className="card pf-medalhas">
        <div className="between">
          <h2 className="h2">Medalhas</h2>
          <span className="small mut">Top 3 da temporada</span>
        </div>
        <div className="pf-meds">
          {LUGARES.map((lugar) => {
            const ts = minhas.filter((c) => c.lugar === lugar).map((c) => c.temporada)
            return (
              <div key={lugar} className={ts.length ? `on t${lugar}` : ''}>
                <Medalha lugar={lugar} size={62} vezes={ts.length} apagada={!ts.length} />
                <b>{MEDALHAS[lugar]}</b>
                <span>{ts.length === 0 ? `${lugar}º lugar` : ts.length === 1 ? `Temporada ${ts[0]}` : `${ts.length} vezes`}</span>
              </div>
            )
          })}
        </div>
      </section>

      {/* Números da temporada, cada um com seu ícone */}
      <section className="card pf-temporada">
        <div className="between">
          <h2 className="h2">Na temporada</h2>
          <span className="small mut">
            {jogos} {jogos === 1 ? 'jogo' : 'jogos'} · {n} {n === 1 ? 'rodada' : 'rodadas'}
          </span>
        </div>
        <div className="pf-nums">
          {[
            { ic: <IconBola size={18} />, v: st?.gols ?? 0, k: 'Gols', sub: n ? `${fmt1((st?.gols ?? 0) / n)}/rodada` : '—', cor: 'yel' },
            { ic: <IconAssist size={18} />, v: st?.assist ?? 0, k: 'Assist.', sub: n ? `${fmt1((st?.assist ?? 0) / n)}/rodada` : '—', cor: 'yel' },
            { ic: <IconRaio size={18} />, v: (st?.gols ?? 0) + (st?.assist ?? 0), k: 'Particip.', sub: 'gols + assist.', cor: '' },
          ].map((x) => (
            <div key={x.k}>
              <span className={`ic ${x.cor}`}>{x.ic}</span>
              <b className={x.cor}>{x.v}</b>
              <span className="k">{x.k}</span>
              <span className="sub">{x.sub}</span>
            </div>
          ))}
        </div>
        {/* Vitórias, empates e derrotas numa barra só */}
        <div className="pf-ved">
          <div className="pf-ved-barra" aria-hidden="true">
            {jogos === 0 && <span style={{ flex: 1, background: 'var(--line)' }} />}
            <span style={{ flex: st?.v ?? 0, background: 'var(--ok)' }} />
            <span style={{ flex: st?.e ?? 0, background: 'var(--dim)' }} />
            <span style={{ flex: st?.d ?? 0, background: 'var(--red)' }} />
          </div>
          <div className="pf-ved-leg">
            <span>
              <span className="ic" style={{ color: 'var(--ok)' }}><IconTrofeu size={15} /></span>
              <b>{st?.v ?? 0}</b> {st?.v === 1 ? 'vitória' : 'vitórias'}
            </span>
            <span>
              <span className="ic mut"><IconIgual size={15} /></span>
              <b>{st?.e ?? 0}</b> {st?.e === 1 ? 'empate' : 'empates'}
            </span>
            <span>
              <span className="ic" style={{ color: 'var(--red)' }}><IconQueda size={15} /></span>
              <b>{st?.d ?? 0}</b> {st?.d === 1 ? 'derrota' : 'derrotas'}
            </span>
          </div>
        </div>
      </section>

      {/* Nível da carta: trilho com os três metais e a marca de onde está */}
      <section className="card pf-nivel">
        <div className="between" style={{ alignItems: 'flex-start' }}>
          <div className="col gap-4">
            <span className="kicker">Nível da carta</span>
            <span className="h2" style={{ fontSize: 22 }}>
              {proxNivel ? `Faltam ${proxNivel.alvo - ovr} para ${proxNivel.nome.toLowerCase()}` : 'Ouro · mantenha a média'}
            </span>
          </div>
          <span className={`pf-ovr ${nivel}`}>{ovr}</span>
        </div>
        <div className="pf-trilho">
          <span className="pf-seg bronze" style={{ flex: 75 - 40 }} />
          <span className="pf-seg prata" style={{ flex: 83 - 75 }} />
          <span className="pf-seg ouro" style={{ flex: 99 - 83 }} />
          <span className="marca" style={{ left: `${Math.max(0, Math.min(100, ((ovr - 40) / (99 - 40)) * 100))}%` }} />
        </div>
        <div className="pf-trilho-leg">
          <span className={nivel === 'bronze' ? 'on' : ''} style={{ flex: 35 }}>Bronze</span>
          <span className={nivel === 'prata' ? 'on' : ''} style={{ flex: 8 }}>Prata 75</span>
          <span className={nivel === 'ouro' ? 'on' : ''} style={{ flex: 16, textAlign: 'right' }}>Ouro 83</span>
        </div>
      </section>

      <Desempenho
        labels={ultimas.map((r) => `R${r.numero}`)}
        series={{
          pts: { label: 'Pontos', v: ultimas.map((r) => r.pts), media: n ? media : 0, un: 'pts' },
          gols: { label: 'Gols', v: ultimas.map((r) => r.gols), media: n ? (st?.gols ?? 0) / n : 0, un: 'gols' },
          ast: { label: 'Assist.', v: ultimas.map((r) => r.assist), media: n ? (st?.assist ?? 0) / n : 0, un: 'assist.' },
        }}
      />

      {/* Ritmo em anéis */}
      <section className="card pf-ritmo">
        <h2 className="h2" style={{ fontSize: 20 }}>Ritmo</h2>
        <div className="pf-aneis">
          {barras.map((b) => (
            <Anel key={b.k} pct={b.pct} cor={b.cor} valor={b.v} rotulo={b.k} />
          ))}
        </div>
      </section>

      <section className="col gap-10">
        <h2 className="h2">Últimos lances</h2>
        {lances.length === 0 && <div className="vazio">Nenhum lance registrado ainda.</div>}
        {lances.slice(0, 6).map((l) => (
          <div key={l.chave} className="item">
            <span className="pf-lance-ic" style={{ background: l.bg, color: l.fg }}>
              {ICONE_LANCE[l.sigla] ?? <b>{l.sigla}</b>}
            </span>
            <div className="col flex-1" style={{ minWidth: 0 }}>
              <span className="bold ellipsis" style={{ fontSize: 14 }}>{l.titulo}</span>
              <span className="small mut">{l.sub}</span>
            </div>
            <span className="cond yel" style={{ fontSize: 17 }}>{l.pts}</span>
          </div>
        ))}
      </section>

      {souEu && (
        <section className="card col gap-10">
          <h2 className="h2" style={{ fontSize: 18 }}>AVISOS NO CELULAR</h2>
          <AtivarAvisos teste={eu.papel === 'capitao' || eu.papel === 'presidente'} />
        </section>
      )}

      {souEu && (
        <div className="col gap-8">
          <Link href="/regras" className="atalho">
            <span className="yel"><IconLivro /></span>
            <span className="flex-1" style={{ fontWeight: 600 }}>Regras do {config.nome_grupo}</span>
            <span className="mut"><IconSeta /></span>
          </Link>
          <Link href="/bem-vindo?rever=1" className="atalho">
            <span className="yel"><IconEstrela /></span>
            <span className="flex-1" style={{ fontWeight: 600 }}>Rever o tour e trocar foto</span>
            <span className="mut"><IconSeta /></span>
          </Link>
        </div>
      )}
    </main>
  )
}
