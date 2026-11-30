'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import Avatar from '@/components/Avatar'
import Quadra, { type NumerosJogo } from '@/components/Quadra'
import { IconLixo, IconMais, IconTroca, IconVoltar } from '@/components/icons'
import { createClient } from '@/lib/supabase/client'
import { PONTOS, corHex, erroMsg } from '@/lib/util'

type Lado = 'A' | 'B'
type Partida = {
  id: number
  numero: number
  rodada: number
  corA: string
  corB: string
  status: 'ao_vivo' | 'encerrada'
  conferir: boolean
  iniciadaEm: string
  encerradaEm: string | null
}
type Jogador = { id: string; lado: Lado; nome: string; avatar?: string | null; posicao?: string | null }
type Gol = { id: number; lado: Lado; autorId: string; assistId: string | null; minuto: number }
type Defesa = { id: number; lado: Lado; jogadorId: string; minuto: number; tipo: 'acao' | 'goleiro' }
type Infracao = { id: number; lado: Lado; jogadorId: string; tipo: 'sebo' | 'mao'; minuto: number }
type Acao = 'gol' | 'assist' | 'defesa' | 'goleiro' | 'sebo' | 'mao'

const ACOES: { id: Acao; rotulo: string; pts: number }[] = [
  { id: 'gol', rotulo: 'Gol', pts: PONTOS.gol },
  { id: 'assist', rotulo: 'Assist.', pts: PONTOS.assist },
  { id: 'defesa', rotulo: 'Defesa', pts: PONTOS.defesa },
  { id: 'goleiro', rotulo: 'Goleiro', pts: PONTOS.goleiro },
  { id: 'sebo', rotulo: 'Sebo', pts: PONTOS.sebo },
  { id: 'mao', rotulo: 'Mão proposital', pts: PONTOS.mao },
]
const INFRACAO_NOME = { sebo: 'Ação de sebo', mao: 'Mão proposital' } as const
const sinal = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`)

const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}
const outro = (l: Lado): Lado => (l === 'A' ? 'B' : 'A')

export default function AoVivo({
  partida,
  jogadores,
  nomes,
  elenco,
  gols,
  defesas,
  infracoes,
  vitorias,
  podeEditar,
  lancar,
}: {
  partida: Partida
  jogadores: Jogador[]
  nomes: Record<string, string>
  elenco: { id: string; nome: string }[]
  gols: Gol[]
  defesas: Defesa[]
  infracoes: Infracao[]
  vitorias: Record<string, number>
  podeEditar: boolean
  lancar: boolean
}) {
  const router = useRouter()
  const aoVivo = partida.status === 'ao_vivo'
  const [corrigindo, setCorrigindo] = useState(false)
  const [autor, setAutor] = useState<Jogador | null>(null)
  const [sel, setSel] = useState<Jogador | null>(null)
  const [assistDe, setAssistDe] = useState<Jogador | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [adicionarEm, setAdicionarEm] = useState<Lado | null>(null)
  const [agora, setAgora] = useState(() => Date.now())
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const editavel = podeEditar && (aoVivo || corrigindo)
  const cor = (l: Lado) => (l === 'A' ? partida.corA : partida.corB)

  useEffect(() => {
    if (!aoVivo || lancar) return
    const t = setInterval(() => setAgora(Date.now()), 1000)
    return () => clearInterval(t)
  }, [aoVivo, lancar])

  // Placar em tempo real para todo mundo
  useEffect(() => {
    const supabase = createClient()
    const canal = supabase
      .channel(`partida-${partida.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'gols', filter: `partida_id=eq.${partida.id}` }, () => router.refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'infracoes', filter: `partida_id=eq.${partida.id}` }, () => router.refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'defesas', filter: `partida_id=eq.${partida.id}` }, () => router.refresh())
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'partidas', filter: `id=eq.${partida.id}` }, () => router.refresh())
      .subscribe()
    return () => {
      supabase.removeChannel(canal)
    }
  }, [partida.id, router])

  const nome = (id: string | null) => (id ? jogadores.find((j) => j.id === id)?.nome ?? nomes[id] ?? '?' : '?')
  const golsDe = (l: Lado) => gols.filter((g) => g.lado === l).length
  const fim = partida.encerradaEm ? new Date(partida.encerradaEm).getTime() : agora
  const decorrido = fim - new Date(partida.iniciadaEm).getTime()

  // Toast curto confirmando o lance
  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(null), 2200)
    return () => clearTimeout(t)
  }, [aviso])

  // Números de cada jogador neste jogo (sem vitória/empate, que só contam no fim)
  const numeros: Record<string, NumerosJogo> = {}
  const n = (id: string) => (numeros[id] ??= { g: 0, a: 0, d: 0, dg: 0, s: 0, m: 0, pts: 0 })
  for (const g of gols) {
    n(g.autorId).g++
    if (g.assistId) n(g.assistId).a++
  }
  for (const d of defesas) d.tipo === 'goleiro' ? n(d.jogadorId).dg++ : n(d.jogadorId).d++
  for (const x of infracoes) x.tipo === 'sebo' ? n(x.jogadorId).s++ : n(x.jogadorId).m++
  for (const v of Object.values(numeros))
    v.pts = v.g * PONTOS.gol + v.a * PONTOS.assist + v.d * PONTOS.defesa + v.dg * PONTOS.goleiro + v.s * PONTOS.sebo + v.m * PONTOS.mao

  async function rodar(fn: () => PromiseLike<{ error: unknown }>) {
    setOcupado(true)
    setErro(null)
    const { error } = await fn()
    setOcupado(false)
    if (error) {
      setErro(erroMsg(error))
      return false
    }
    router.refresh()
    return true
  }

  async function registrar(assistId: string | null) {
    if (!autor) return
    const minuto = lancar || !aoVivo ? 1 : Math.max(1, Math.ceil(decorrido / 60000))
    const a = autor
    setAutor(null)
    const ok = await rodar(() => createClient().from('gols').insert({ partida_id: partida.id, lado: a.lado, autor_id: a.id, assist_id: assistId, minuto }))
    if (ok) setAviso(`Gol de ${a.nome}${assistId ? ` (assist. ${nome(assistId)})` : ''}`)
  }

  /** Começou pela assistência: escolhe quem fez o gol. */
  async function registrarPorAssistencia(autorId: string) {
    if (!assistDe) return
    const minuto = lancar || !aoVivo ? 1 : Math.max(1, Math.ceil(decorrido / 60000))
    const a = assistDe
    setAssistDe(null)
    const ok = await rodar(() => createClient().from('gols').insert({ partida_id: partida.id, lado: a.lado, autor_id: autorId, assist_id: a.id, minuto }))
    if (ok) setAviso(`Gol de ${nome(autorId)} (assist. ${a.nome})`)
  }

  async function marcar(j: Jogador, acao: Acao) {
    setSel(null)
    if (acao === 'gol') return setAutor(j)
    if (acao === 'assist') return setAssistDe(j)
    const minuto = lancar || !aoVivo ? 1 : Math.max(1, Math.ceil(decorrido / 60000))
    const supabase = createClient()
    const ok =
      acao === 'defesa' || acao === 'goleiro'
        ? await rodar(() => supabase.from('defesas').insert({ partida_id: partida.id, lado: j.lado, jogador_id: j.id, minuto, tipo: acao === 'goleiro' ? 'goleiro' : 'acao' }))
        : await rodar(() => supabase.from('infracoes').insert({ partida_id: partida.id, lado: j.lado, jogador_id: j.id, tipo: acao, minuto }))
    const info = ACOES.find((x) => x.id === acao)!
    if (ok) setAviso(`${info.rotulo} · ${j.nome} (${sinal(info.pts)})`)
  }

  async function trocarDeTime(j: Jogador) {
    setSel(null)
    await rodar(() => createClient().from('partida_jogadores').upsert({ partida_id: partida.id, jogador_id: j.id, lado: outro(j.lado) }))
  }

  async function apagarDefesa(d: Defesa) {
    if (!confirm(`Apagar a ${d.tipo === 'goleiro' ? 'defesa de goleiro' : 'ação de defesa'} de ${nome(d.jogadorId)}?`)) return
    await rodar(() => createClient().from('defesas').delete().eq('id', d.id))
  }

  async function apagarInfracao(x: Infracao) {
    if (!confirm(`Apagar ${INFRACAO_NOME[x.tipo].toLowerCase()} de ${nome(x.jogadorId)}?`)) return
    await rodar(() => createClient().from('infracoes').delete().eq('id', x.id))
  }

  async function tirar(j: Jogador) {
    if (
      gols.some((g) => g.autorId === j.id || g.assistId === j.id) ||
      defesas.some((d) => d.jogadorId === j.id) ||
      infracoes.some((x) => x.jogadorId === j.id)
    ) {
      setAutor(null)
      setSel(null)
      return setErro(`${j.nome} tem lance neste jogo. Apague o lance antes de tirar do time.`)
    }
    setAutor(null)
    setSel(null)
    await rodar(() => createClient().from('partida_jogadores').delete().eq('partida_id', partida.id).eq('jogador_id', j.id))
  }

  async function adicionar(id: string, lado: Lado) {
    setAdicionarEm(null)
    await rodar(() => createClient().from('partida_jogadores').upsert({ partida_id: partida.id, jogador_id: id, lado }))
  }

  async function apagar(g: Gol) {
    if (!confirm(`Apagar o gol de ${nome(g.autorId)}?`)) return
    await rodar(() => createClient().from('gols').delete().eq('id', g.id))
  }

  /** Corrige o time do gol e leva autor e assistência junto na escalação. */
  async function trocarTime(g: Gol) {
    const novo = outro(g.lado)
    const supabase = createClient()
    await rodar(async () => {
      const r = await supabase.from('gols').update({ lado: novo }).eq('id', g.id)
      if (r.error) return r
      const ids = [g.autorId, g.assistId].filter(Boolean) as string[]
      return supabase.from('partida_jogadores').upsert(ids.map((jogador_id) => ({ partida_id: partida.id, jogador_id, lado: novo })))
    })
  }

  async function encerrar() {
    const a = golsDe('A')
    const b = golsDe('B')
    const resultado = a === b ? 'empate' : `vitória do ${a > b ? partida.corA : partida.corB}`
    if (!confirm(`${lancar ? 'Salvar' : 'Encerrar'} o jogo ${a} × ${b} (${resultado})?`)) return
    const ok = await rodar(() =>
      createClient().from('partidas').update({ status: 'encerrada', encerrada_em: new Date().toISOString() }).eq('id', partida.id),
    )
    if (ok) router.push('/partida')
  }

  /** Jogo lançado sem os times: coloca autores/assistências na escalação e libera vitória/derrota. */
  async function marcarConferido() {
    if (!confirm('Os gols de cada time e quem jogou estão certos? A partir daqui o jogo conta vitória e derrota.')) return
    const supabase = createClient()
    const linhas = new Map<string, Lado>()
    for (const j of jogadores) linhas.set(j.id, j.lado)
    for (const g of gols) for (const x of [g.autorId, g.assistId]) if (x && !linhas.has(x)) linhas.set(x, g.lado)
    const ok = await rodar(async () => {
      if (linhas.size) {
        const r = await supabase
          .from('partida_jogadores')
          .upsert([...linhas].map(([jogador_id, lado]) => ({ partida_id: partida.id, jogador_id, lado })))
        if (r.error) return r
      }
      return supabase.from('partidas').update({ conferir: false }).eq('id', partida.id)
    })
    if (ok) setCorrigindo(false)
  }

  async function excluirJogo() {
    if (!confirm(`Excluir o jogo ${partida.numero} e todos os lances dele?`)) return
    const ok = await rodar(() => createClient().from('partidas').delete().eq('id', partida.id))
    if (ok) router.push('/partida')
  }

  const placarTime = (l: Lado) => {
    const v = vitorias[cor(l)] ?? 0
    return (
      <div className="col" style={{ alignItems: 'center', gap: 6 }}>
        <div style={{ width: 44, height: 44, borderRadius: 22, background: corHex(cor(l)), boxShadow: '0 0 0 1px #4A4A45' }} />
        <span className="bold" style={{ fontSize: 14 }}>{cor(l)}</span>
        <span className="mut" style={{ fontSize: 11 }}>
          {v} {v === 1 ? 'vitória' : 'vitórias'} hoje
        </span>
      </div>
    )
  }

  const naPartida = new Set(jogadores.map((j) => j.id))

  return (
    <main className="screen" style={{ gap: 16 }}>
      <div className="between">
        <Link href="/partida" className="icon-btn" aria-label="Voltar">
          <IconVoltar />
        </Link>
        <div className="col" style={{ alignItems: 'center' }}>
          <span className="small mut" style={{ textTransform: 'uppercase', letterSpacing: 1 }}>
            Rodada {partida.rodada} · Jogo {partida.numero}
          </span>
          {aoVivo && !lancar ? (
            <span className="row bold org" style={{ gap: 6, fontSize: 14 }} suppressHydrationWarning>
              <span className="ao-vivo-dot" />
              AO VIVO · {mmss(decorrido)}
            </span>
          ) : aoVivo ? (
            <span className="bold yel" style={{ fontSize: 14 }}>LANÇANDO RESULTADO</span>
          ) : (
            <span className="bold mut" style={{ fontSize: 14 }}>{corrigindo ? 'CORRIGINDO' : 'ENCERRADO'}</span>
          )}
        </div>
        {podeEditar && !aoVivo ? (
          <button className={`btn sm${corrigindo ? ' yel' : ''}`} style={{ height: 44, borderRadius: 22 }} onClick={() => setCorrigindo((c) => !c)}>
            {corrigindo ? 'Pronto' : 'Corrigir'}
          </button>
        ) : (
          <span style={{ width: 44 }} />
        )}
      </div>

      <div className="card grid-3" style={{ alignItems: 'center', borderRadius: 24, padding: '18px 16px' }}>
        {placarTime('A')}
        <div className="cond row" style={{ justifyContent: 'center', gap: 8, fontSize: 60 }} aria-live="polite">
          <span>{golsDe('A')}</span>
          <span style={{ color: 'var(--dim)', fontSize: 40 }}>:</span>
          <span>{golsDe('B')}</span>
        </div>
        {placarTime('B')}
      </div>

      {partida.conferir && (
        <div className="card tight col gap-8" style={{ borderColor: 'var(--org)' }}>
          <span className="bold org">Times a conferir</span>
          <span className="s13 mut">
            Este jogo foi lançado só com os gols. Os gols e assistências já contam no ranking; vitória e derrota só contam
            depois de conferir.{podeEditar ? ' Toque em Corrigir, ajuste o time de cada gol e quem jogou, e marque como conferido.' : ''}
          </span>
          {podeEditar && corrigindo && (
            <button className="btn yel full" disabled={ocupado} onClick={marcarConferido}>Está certo: marcar como conferido</button>
          )}
        </div>
      )}

      {editavel && (
        <span className="passo">
          <b>1</b> Toque no jogador para marcar um lance ou ver os números dele.
        </span>
      )}
      <Quadra
        jogadores={jogadores}
        corA={partida.corA}
        corB={partida.corB}
        numeros={numeros}
        onTocar={(j) => setSel(j as Jogador)}
        onAdicionar={editavel ? setAdicionarEm : undefined}
      />
      {editavel && (
        <div className="grid-2">
          {(['A', 'B'] as Lado[]).map((l) => (
            <button key={l} className="btn ghost sm" style={{ height: 40 }} onClick={() => setAdicionarEm(l)} disabled={ocupado}>
              <IconMais size={14} stroke={2.4} /> Jogador no {cor(l)}
            </button>
          ))}
        </div>
      )}
      {erro && <span className="erro" role="alert">{erro}</span>}

      {podeEditar && aoVivo && (
        <button className="btn org full" style={{ height: 52 }} onClick={encerrar} disabled={ocupado}>
          {lancar ? 'Salvar jogo' : 'Encerrar jogo'}
        </button>
      )}

      <section className="col gap-8">
        <h2 className="h2" style={{ fontSize: 18 }}>GOLS</h2>
        {gols.length === 0 && <div className="vazio">Nenhum gol ainda.</div>}
        {gols.map((g) => (
          <div key={g.id} className="item">
            <span style={{ width: 10, height: 10, borderRadius: 5, background: corHex(cor(g.lado)), boxShadow: '0 0 0 1px #4A4A45', flexShrink: 0 }} />
            <div className="col flex-1" style={{ minWidth: 0 }}>
              <span className="bold ellipsis" style={{ fontSize: 14 }}>Gol de {nome(g.autorId)}</span>
              <span className="small mut ellipsis">
                {cor(g.lado)} · {g.assistId ? `assist. de ${nome(g.assistId)}` : 'sem assistência'}
              </span>
            </div>
            {editavel && (
              <>
                <button className="icon-btn" style={{ width: 36, height: 36 }} aria-label={`Passar gol de ${nome(g.autorId)} para o ${cor(outro(g.lado))}`} title="Trocar de time" onClick={() => trocarTime(g)} disabled={ocupado}>
                  <IconTroca />
                </button>
                <button className="icon-btn" style={{ width: 36, height: 36 }} aria-label={`Apagar gol de ${nome(g.autorId)}`} onClick={() => apagar(g)} disabled={ocupado}>
                  <IconLixo />
                </button>
              </>
            )}
          </div>
        ))}
      </section>

      {defesas.length > 0 && (
        <section className="col gap-8">
          <h2 className="h2" style={{ fontSize: 18 }}>DEFESAS</h2>
          {defesas.map((d) => (
            <div key={d.id} className="item">
              <span style={{ width: 10, height: 10, borderRadius: 5, background: corHex(cor(d.lado)), boxShadow: '0 0 0 1px #4A4A45', flexShrink: 0 }} />
              <div className="col flex-1" style={{ minWidth: 0 }}>
                <span className="bold ellipsis" style={{ fontSize: 14 }}>
                  {d.tipo === 'goleiro' ? 'Defesa de goleiro' : 'Ação de defesa'} · {nome(d.jogadorId)}
                </span>
                <span className="small mut ellipsis">{cor(d.lado)} · +{d.tipo === 'goleiro' ? PONTOS.goleiro : PONTOS.defesa} pts</span>
              </div>
              {editavel && (
                <button className="icon-btn" style={{ width: 36, height: 36 }} aria-label={`Apagar defesa de ${nome(d.jogadorId)}`} onClick={() => apagarDefesa(d)} disabled={ocupado}>
                  <IconLixo />
                </button>
              )}
            </div>
          ))}
        </section>
      )}

      {infracoes.length > 0 && (
        <section className="col gap-8">
          <h2 className="h2" style={{ fontSize: 18 }}>INFRAÇÕES</h2>
          {infracoes.map((x) => (
            <div key={x.id} className="item">
              <span style={{ width: 10, height: 10, borderRadius: 5, background: corHex(cor(x.lado)), boxShadow: '0 0 0 1px #4A4A45', flexShrink: 0 }} />
              <div className="col flex-1" style={{ minWidth: 0 }}>
                <span className="bold ellipsis" style={{ fontSize: 14 }}>
                  {INFRACAO_NOME[x.tipo]} · {nome(x.jogadorId)}
                </span>
                <span className="small ellipsis" style={{ color: 'var(--neg)' }}>
                  {cor(x.lado)} · {sinal(PONTOS[x.tipo])} pts{x.tipo === 'mao' ? ' · 2 min fora' : ''}
                </span>
              </div>
              {editavel && (
                <button className="icon-btn" style={{ width: 36, height: 36 }} aria-label={`Apagar infração de ${nome(x.jogadorId)}`} onClick={() => apagarInfracao(x)} disabled={ocupado}>
                  <IconLixo />
                </button>
              )}
            </div>
          ))}
        </section>
      )}

      {podeEditar && corrigindo && (
        <button className="btn sm" style={{ background: 'transparent', color: 'var(--mut)', alignSelf: 'center' }} onClick={excluirJogo}>
          Excluir este jogo
        </button>
      )}

      {/* Ficha do jogador: números no jogo + lances */}
      {sel &&
        (() => {
          const nj = numeros[sel.id]
          const pts = nj?.pts ?? 0
          const anel = corHex(cor(sel.lado)) === '#0B0B0A' ? '#8A8A84' : corHex(cor(sel.lado))
          const lance = (id: Acao) => {
            const a = ACOES.find((x) => x.id === id)!
            if (id === 'gol')
              return (
                <button key={id} className="btn yel seta full" disabled={ocupado} onClick={() => marcar(sel, id)}>
                  {a.rotulo}
                  <span className="bola cond" style={{ fontSize: 18 }}>{sinal(a.pts)}</span>
                </button>
              )
            return (
              <button key={id} className={`jog-btn lance${a.pts < 0 ? ' neg' : ''}`} disabled={ocupado} onClick={() => marcar(sel, id)}>
                <span className="bold">{a.rotulo}</span>
                <span className="lance-pts">{sinal(a.pts)}</span>
              </button>
            )
          }
          return (
            <div className="sheet-bg" onClick={(e) => e.target === e.currentTarget && setSel(null)}>
              <div className="card sheet ficha" role="dialog" aria-label={sel.nome}>
                <div className="ficha-topo">
                  <Avatar id={sel.avatar} nome={sel.nome} size={52} borda={anel} />
                  <div className="col flex-1" style={{ minWidth: 0, gap: 2 }}>
                    <span className="ficha-nome">{sel.nome}</span>
                    <span className="ficha-sub">
                      <span style={{ width: 8, height: 8, borderRadius: 4, background: corHex(cor(sel.lado)), boxShadow: '0 0 0 1px #6b6b64' }} />
                      {cor(sel.lado)}
                      {sel.posicao ? ` · ${sel.posicao}` : ''}
                    </span>
                  </div>
                  <button className="icon-btn" aria-label="Fechar" onClick={() => setSel(null)} style={{ alignSelf: 'flex-start' }}>
                    ✕
                  </button>
                </div>

                <div className="ficha-numeros card tight">
                  <div className="destaque">
                    <b className={pts < 0 ? 'neg' : ''}>{pts > 0 ? `+${pts}` : pts}</b>
                    <span>pts</span>
                  </div>
                  {(
                    [
                      ['Gols', nj?.g ?? 0],
                      ['Assist.', nj?.a ?? 0],
                      ['Defesas', (nj?.d ?? 0) + (nj?.dg ?? 0)],
                      ['Faltas', (nj?.s ?? 0) + (nj?.m ?? 0)],
                    ] as const
                  ).map(([k, v]) => (
                    <div key={k}>
                      <b>{v}</b>
                      <span>{k}</span>
                    </div>
                  ))}
                </div>

                {editavel && (
                  <div className="ficha-lances">
                    {lance('gol')}
                    <div className="tres">
                      {lance('assist')}
                      {lance('defesa')}
                      {lance('goleiro')}
                    </div>
                    <div className="dois">
                      {lance('sebo')}
                      {lance('mao')}
                    </div>
                  </div>
                )}

                <div className="between">
                  {editavel ? (
                    <button className="btn sm" style={{ background: 'transparent', color: 'var(--mut)', boxShadow: 'none', borderColor: 'transparent' }} onClick={() => tirar(sel)} disabled={ocupado}>
                      Tirar do jogo
                    </button>
                  ) : (
                    <span />
                  )}
                  <div className="row" style={{ gap: 8 }}>
                    {editavel && (
                      <button className="btn sm" onClick={() => trocarDeTime(sel)} disabled={ocupado}>
                        Ir p/ {cor(outro(sel.lado))}
                      </button>
                    )}
                    <Link href={`/perfil?id=${sel.id}`} className="btn sm">
                      Ver perfil
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )
        })()}

      {/* Começou pela assistência: quem fez o gol? */}
      {assistDe && (
        <div className="sheet-bg" onClick={(e) => e.target === e.currentTarget && setAssistDe(null)}>
          <div className="card sheet col gap-12" role="dialog" aria-label={`Assistência de ${assistDe.nome}`}>
            <div className="col gap-4">
              <span className="kicker">Assistência de {assistDe.nome}</span>
              <span className="cond" style={{ fontSize: 28 }}>QUEM FEZ O GOL?</span>
            </div>
            <div className="grid-2">
              {jogadores
                .filter((j) => j.lado === assistDe.lado && j.id !== assistDe.id)
                .map((j) => (
                  <button key={j.id} className="jog-btn" onClick={() => registrarPorAssistencia(j.id)} disabled={ocupado}>
                    <span className="bold ellipsis" style={{ maxWidth: '100%' }}>{j.nome}</span>
                  </button>
                ))}
            </div>
            <button className="btn sm" onClick={() => setAssistDe(null)}>Cancelar</button>
          </div>
        </div>
      )}

      {aviso && <div className="toast-lance" role="status">✓ {aviso}</div>}

      {/* Assistência */}
      {autor && (
        <div className="sheet-bg" onClick={(e) => e.target === e.currentTarget && setAutor(null)}>
          <div className="card sheet col gap-12" role="dialog" aria-label={`Gol de ${autor.nome}`}>
            <div className="col gap-4">
              <span className="kicker">Gol do {cor(autor.lado)}</span>
              <span className="cond" style={{ fontSize: 28 }}>{autor.nome.toUpperCase()}</span>
              <span className="s13 mut">Quem deu a assistência?</span>
            </div>
            <div className="grid-2">
              {jogadores
                .filter((j) => j.lado === autor.lado && j.id !== autor.id)
                .map((j) => (
                  <button key={j.id} className="jog-btn" onClick={() => registrar(j.id)} disabled={ocupado}>
                    <span className="bold ellipsis" style={{ maxWidth: '100%' }}>{j.nome}</span>
                  </button>
                ))}
            </div>
            <button className="btn yel full" onClick={() => registrar(null)} disabled={ocupado}>Sem assistência</button>
            <div className="between">
              <button className="btn sm" style={{ background: 'transparent', color: 'var(--mut)' }} onClick={() => tirar(autor)}>
                Tirar {autor.nome} do time
              </button>
              <button className="btn sm" onClick={() => setAutor(null)}>Cancelar</button>
            </div>
          </div>
        </div>
      )}

      {/* Adicionar jogador ao time */}
      {adicionarEm && (
        <div className="sheet-bg" onClick={(e) => e.target === e.currentTarget && setAdicionarEm(null)}>
          <div className="card sheet col gap-12" role="dialog" aria-label={`Adicionar jogador ao ${cor(adicionarEm)}`}>
            <div className="between">
              <span className="h2">ADICIONAR AO {cor(adicionarEm).toUpperCase()}</span>
              <button className="btn sm" onClick={() => setAdicionarEm(null)}>Fechar</button>
            </div>
            <div className="grid-2">
              {elenco
                .filter((p) => !naPartida.has(p.id))
                .map((p) => (
                  <button key={p.id} className="jog-btn" onClick={() => adicionar(p.id, adicionarEm)} disabled={ocupado}>
                    <span className="bold ellipsis" style={{ maxWidth: '100%' }}>{p.nome}</span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
