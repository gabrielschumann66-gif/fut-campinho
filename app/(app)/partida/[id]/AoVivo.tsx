'use client'

import { confirmar } from '@/components/Confirmar'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { ComMedalha } from '@/components/MedalhaDoNome'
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
  pausadaEm: string | null
  pausaMs: number
}
type Jogador = { id: string; lado: Lado; nome: string; avatar?: string | null; posicao?: string | null; vaga?: number | null; saiu?: boolean }
type Gol = { id: number; lado: Lado; autorId: string; assistId: string | null; minuto: number }
type Defesa = { id: number; lado: Lado; jogadorId: string; minuto: number; tipo: 'acao' | 'goleiro' | 'trave' }
type Infracao = { id: number; lado: Lado; jogadorId: string; tipo: 'sebo' | 'mao'; minuto: number }
type Acao = 'gol' | 'assist' | 'defesa' | 'goleiro' | 'trave' | 'sebo' | 'mao'

const ACOES: { id: Acao; rotulo: string; pts: number }[] = [
  { id: 'gol', rotulo: 'Gol', pts: PONTOS.gol },
  { id: 'assist', rotulo: 'Assist.', pts: PONTOS.assist },
  { id: 'defesa', rotulo: 'Defesa', pts: PONTOS.defesa },
  { id: 'goleiro', rotulo: 'Goleiro', pts: PONTOS.goleiro },
  { id: 'trave', rotulo: 'Bola na trave', pts: PONTOS.trave },
  { id: 'sebo', rotulo: 'Sebo', pts: PONTOS.sebo },
  { id: 'mao', rotulo: 'Mão proposital', pts: PONTOS.mao },
]
const INFRACAO_NOME = { sebo: 'Ação de sebo', mao: 'Mão proposital' } as const
/** Nome e pontos de cada lance guardado na tabela de defesas */
const DEFESA_INFO = {
  acao: { nome: 'Ação de defesa', pts: PONTOS.defesa },
  goleiro: { nome: 'Defesa de goleiro', pts: PONTOS.goleiro },
  trave: { nome: 'Bola na trave', pts: PONTOS.trave },
} as const
const sinal = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`)

const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}
const outro = (l: Lado): Lado => (l === 'A' ? 'B' : 'A')

/** Tempo regulamentar de cada partida */
const DURACAO = 10 * 60 * 1000

/** Apito de fim de tempo (três silvos), feito na hora com o áudio do navegador. */
let audio: AudioContext | null = null
function liberarSom() {
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume()
  } catch {}
}
function apitar() {
  try {
    navigator.vibrate?.([350, 120, 350, 120, 900])
  } catch {}
  if (!audio) return
  const t0 = audio.currentTime + 0.05
  const silvos: [number, number][] = [
    [0, 0.32],
    [0.45, 0.32],
    [0.9, 1.1],
  ]
  for (const [ini, dur] of silvos) {
    const osc = audio.createOscillator()
    const trem = audio.createOscillator()
    const tremGanho = audio.createGain()
    const vol = audio.createGain()
    osc.type = 'square'
    osc.frequency.value = 2350
    trem.frequency.value = 28 // o "trinado" da bolinha do apito
    tremGanho.gain.value = 140
    trem.connect(tremGanho).connect(osc.frequency)
    vol.gain.setValueAtTime(0, t0 + ini)
    vol.gain.linearRampToValueAtTime(0.22, t0 + ini + 0.02)
    vol.gain.setValueAtTime(0.22, t0 + ini + dur - 0.05)
    vol.gain.linearRampToValueAtTime(0, t0 + ini + dur)
    osc.connect(vol).connect(audio.destination)
    for (const o of [osc, trem]) {
      o.start(t0 + ini)
      o.stop(t0 + ini + dur)
    }
  }
}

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
  const [substituir, setSubstituir] = useState<Jogador | null>(null)
  const [vagasLocais, setVagasLocais] = useState<Record<string, number>>({})
  const [agora, setAgora] = useState(() => Date.now())
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const editavel = podeEditar && (aoVivo || corrigindo)
  const cor = (l: Lado) => (l === 'A' ? partida.corA : partida.corB)
  const pausado = aoVivo && !!partida.pausadaEm
  const relogio = aoVivo && !lancar

  useEffect(() => {
    if (!relogio || pausado) return
    const t = setInterval(() => setAgora(Date.now()), 500)
    return () => clearInterval(t)
  }, [relogio, pausado])

  // O navegador só deixa tocar som depois de um toque na tela
  useEffect(() => {
    if (!relogio) return
    window.addEventListener('pointerdown', liberarSom)
    return () => window.removeEventListener('pointerdown', liberarSom)
  }, [relogio])

  // Volta ao que está no banco quando os dados chegam (o arrasto já foi salvo)
  useEffect(() => setVagasLocais({}), [jogadores])

  // Placar em tempo real para todo mundo
  useEffect(() => {
    const supabase = createClient()
    const canal = supabase
      .channel(`partida-${partida.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'gols', filter: `partida_id=eq.${partida.id}` }, () => router.refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'infracoes', filter: `partida_id=eq.${partida.id}` }, () => router.refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'defesas', filter: `partida_id=eq.${partida.id}` }, () => router.refresh())
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'partidas', filter: `id=eq.${partida.id}` }, () => router.refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'partida_jogadores', filter: `partida_id=eq.${partida.id}` }, () => router.refresh())
      .subscribe()
    return () => {
      supabase.removeChannel(canal)
    }
  }, [partida.id, router])

  const nome = (id: string | null) => (id ? jogadores.find((j) => j.id === id)?.nome ?? nomes[id] ?? '?' : '?')
  const golsDe = (l: Lado) => gols.filter((g) => g.lado === l).length
  const fim = partida.encerradaEm
    ? new Date(partida.encerradaEm).getTime()
    : partida.pausadaEm
      ? new Date(partida.pausadaEm).getTime()
      : agora
  const decorrido = fim - new Date(partida.iniciadaEm).getTime() - (partida.pausaMs ?? 0)
  const esgotado = decorrido >= DURACAO

  // Apito ao bater 10 minutos (uma vez por jogo, só se a tela estava aberta na hora)
  useEffect(() => {
    if (!relogio || pausado || decorrido < DURACAO || decorrido > DURACAO + 15000) return
    const chave = `fut-apito-${partida.id}`
    try {
      if (sessionStorage.getItem(chave)) return
      sessionStorage.setItem(chave, '1')
    } catch {}
    apitar()
  }, [relogio, pausado, decorrido, partida.id])

  async function pausarOuRetomar() {
    const supabase = createClient()
    if (partida.pausadaEm) {
      const parado = Date.now() - new Date(partida.pausadaEm).getTime()
      await rodar(() => supabase.from('partidas').update({ pausada_em: null, pausa_ms: (partida.pausaMs ?? 0) + Math.max(0, parado) }).eq('id', partida.id))
    } else {
      await rodar(() => supabase.from('partidas').update({ pausada_em: new Date().toISOString() }).eq('id', partida.id))
    }
  }

  // Toast curto confirmando o lance
  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(null), 2200)
    return () => clearTimeout(t)
  }, [aviso])

  // Números de cada jogador neste jogo (sem vitória/empate, que só contam no fim)
  const numeros: Record<string, NumerosJogo> = {}
  const n = (id: string) => (numeros[id] ??= { g: 0, a: 0, d: 0, dg: 0, t: 0, s: 0, m: 0, pts: 0 })
  for (const g of gols) {
    n(g.autorId).g++
    if (g.assistId) n(g.assistId).a++
  }
  for (const d of defesas) d.tipo === 'goleiro' ? n(d.jogadorId).dg++ : d.tipo === 'trave' ? n(d.jogadorId).t++ : n(d.jogadorId).d++
  for (const x of infracoes) x.tipo === 'sebo' ? n(x.jogadorId).s++ : n(x.jogadorId).m++
  for (const v of Object.values(numeros))
    v.pts = v.g * PONTOS.gol + v.a * PONTOS.assist + v.d * PONTOS.defesa + v.dg * PONTOS.goleiro + v.t * PONTOS.trave + v.s * PONTOS.sebo + v.m * PONTOS.mao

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
      acao === 'defesa' || acao === 'goleiro' || acao === 'trave'
        ? await rodar(() => supabase.from('defesas').insert({ partida_id: partida.id, lado: j.lado, jogador_id: j.id, minuto, tipo: acao === 'defesa' ? 'acao' : acao }))
        : await rodar(() => supabase.from('infracoes').insert({ partida_id: partida.id, lado: j.lado, jogador_id: j.id, tipo: acao, minuto }))
    const info = ACOES.find((x) => x.id === acao)!
    if (ok) setAviso(`${info.rotulo} · ${j.nome} (${sinal(info.pts)})`)
  }

  async function trocarDeTime(j: Jogador) {
    setSel(null)
    await rodar(() => createClient().from('partida_jogadores').upsert({ partida_id: partida.id, jogador_id: j.id, lado: outro(j.lado), vaga: null }))
  }

  /** Arrastou na quadra: salva a vaga de cada jogador do time. */
  async function mover(lado: Lado, vagas: Record<string, number>) {
    setVagasLocais((v) => ({ ...v, ...vagas }))
    await rodar(() =>
      createClient()
        .from('partida_jogadores')
        .upsert(Object.entries(vagas).map(([jogador_id, vaga]) => ({ partida_id: partida.id, jogador_id, lado, vaga }))),
    )
  }

  const temLance = (id: string) =>
    gols.some((g) => g.autorId === id || g.assistId === id) || defesas.some((d) => d.jogadorId === id) || infracoes.some((x) => x.jogadorId === id)

  /**
   * Substituição (lesão, cansaço…): quem sai some da quadra mas mantém os lances que já fez.
   * Quem entra fica no mesmo lugar. Sem substituto, o time só fica com um a menos.
   */
  async function trocar(sai: Jogador, entraId: string | null) {
    setSubstituir(null)
    setSel(null)
    setAutor(null)
    const supabase = createClient()
    const ok = await rodar(async () => {
      const r = temLance(sai.id)
        ? await supabase.from('partida_jogadores').update({ saiu: true, vaga: null }).eq('partida_id', partida.id).eq('jogador_id', sai.id)
        : await supabase.from('partida_jogadores').delete().eq('partida_id', partida.id).eq('jogador_id', sai.id)
      if (r.error || !entraId) return r
      return supabase
        .from('partida_jogadores')
        .upsert({ partida_id: partida.id, jogador_id: entraId, lado: sai.lado, saiu: false, vaga: vagasLocais[sai.id] ?? sai.vaga ?? null })
    })
    if (ok) setAviso(entraId ? `Sai ${sai.nome}, entra ${nome(entraId)}` : `${sai.nome} saiu do jogo`)
  }

  async function voltar(j: Jogador) {
    const ok = await rodar(() =>
      createClient().from('partida_jogadores').update({ saiu: false, vaga: null }).eq('partida_id', partida.id).eq('jogador_id', j.id),
    )
    if (ok) setAviso(`${j.nome} voltou pro ${cor(j.lado)}`)
  }

  async function apagarDefesa(d: Defesa) {
    if (!(await confirmar(`Apagar ${DEFESA_INFO[d.tipo].nome.toLowerCase()} de ${nome(d.jogadorId)}?`))) return
    await rodar(() => createClient().from('defesas').delete().eq('id', d.id))
  }

  async function apagarInfracao(x: Infracao) {
    if (!(await confirmar(`Apagar ${INFRACAO_NOME[x.tipo].toLowerCase()} de ${nome(x.jogadorId)}?`))) return
    await rodar(() => createClient().from('infracoes').delete().eq('id', x.id))
  }

  async function adicionar(id: string, lado: Lado) {
    setAdicionarEm(null)
    await rodar(() => createClient().from('partida_jogadores').upsert({ partida_id: partida.id, jogador_id: id, lado, saiu: false, vaga: null }))
  }

  async function apagar(g: Gol) {
    if (!(await confirmar(`Apagar o gol de ${nome(g.autorId)}?`))) return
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
    if (!(await confirmar(`${lancar ? 'Salvar' : 'Encerrar'} o jogo ${a} × ${b}?
${resultado[0].toUpperCase() + resultado.slice(1)}.`, { acao: lancar ? 'Salvar jogo' : 'Encerrar jogo' }))) return
    const ok = await rodar(() =>
      createClient().from('partidas').update({ status: 'encerrada', encerrada_em: new Date().toISOString() }).eq('id', partida.id),
    )
    if (ok) router.push('/partida')
  }

  /** Jogo lançado sem os times: coloca autores/assistências na escalação e libera vitória/derrota. */
  async function marcarConferido() {
    if (!(await confirmar('Os gols de cada time e quem jogou estão certos? A partir daqui o jogo conta vitória e derrota.'))) return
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
    if (!(await confirmar(`Excluir o jogo ${partida.numero} e todos os lances dele?`))) return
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

  const emCampo = jogadores.filter((j) => !j.saiu).map((j) => (j.id in vagasLocais ? { ...j, vaga: vagasLocais[j.id] } : j))
  const sairam = jogadores.filter((j) => j.saiu)
  const naPartida = new Set(emCampo.map((j) => j.id))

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
            <span className={`row bold ${pausado ? 'yel' : 'org'}`} style={{ gap: 6, fontSize: 14 }}>
              {!pausado && <span className="ao-vivo-dot" />}
              {pausado ? 'PAUSADO' : 'AO VIVO'}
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

      {/* Cronômetro: pílula pequena presa no topo. O foco é a quadra; o tempo é só apoio. */}
      {relogio && (
        <div className={`relogio-pilula${pausado ? ' pausado' : ''}${esgotado ? ' esgotado' : ''}`} role="timer" aria-label="Tempo de jogo">
          <span className="relogio-pilula-num" suppressHydrationWarning>
            {esgotado ? `+${mmss(decorrido - DURACAO)}` : mmss(decorrido)}
          </span>
          {podeEditar && (
            <button className={`relogio-pilula-btn${pausado ? ' play' : ''}`} onClick={pausarOuRetomar} disabled={ocupado} aria-label={pausado ? 'Retomar o relógio' : 'Pausar o relógio'}>
              {pausado ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5Z" />
                </svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <rect x="5" y="4" width="5" height="16" rx="1.5" />
                  <rect x="14" y="4" width="5" height="16" rx="1.5" />
                </svg>
              )}
            </button>
          )}
        </div>
      )}

      <div className="card grid-3" style={{ alignItems: 'center', borderRadius: 24, padding: '18px 16px' }}>
        {placarTime('A')}
        <div className="cond row" style={{ justifyContent: 'center', gap: 8, fontSize: 60 }} aria-live="polite">
          <span>{golsDe('A')}</span>
          <span style={{ color: 'var(--dim)', fontSize: 40 }}>:</span>
          <span>{golsDe('B')}</span>
        </div>
        {placarTime('B')}
      </div>

      {/* Depois do jogo: alguém contestou? Dá para editar os lances */}
      {podeEditar && !aoVivo && !corrigindo && (
        <div className="card col gap-10" style={{ borderColor: 'var(--yel-line)' }}>
          <div className="col" style={{ gap: 2 }}>
            <span className="kicker">Alguém contestou?</span>
            <span className="s13 mut">
              Edite gols, assistências, defesas e quem jogou. O ranking e o craque da rodada recalculam sozinhos.
            </span>
          </div>
          <button className="btn yel full" onClick={() => setCorrigindo(true)}>
            Editar lances deste jogo
          </button>
        </div>
      )}
      {podeEditar && !aoVivo && corrigindo && (
        <div className="card tight between" style={{ borderColor: 'var(--yel)', background: 'var(--yel-soft)' }}>
          <span className="s13">
            <b className="yel">Editando o jogo.</b> Toque no jogador para lançar ou apague nas listas abaixo.
          </span>
          <button className="btn sm yel" onClick={() => setCorrigindo(false)}>
            Concluir
          </button>
        </div>
      )}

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
          <b>1</b> Toque no jogador para marcar um lance. Arraste para mudar de lugar.
        </span>
      )}
      <Quadra
        jogadores={emCampo}
        corA={partida.corA}
        corB={partida.corB}
        numeros={numeros}
        onTocar={(j) => setSel(j as Jogador)}
        onAdicionar={editavel ? setAdicionarEm : undefined}
        onMover={editavel ? mover : undefined}
      />
      {sairam.length > 0 && (
        <div className="col gap-6">
          <span className="small mut" style={{ textTransform: 'uppercase', letterSpacing: 1 }}>Saíram do jogo · lances continuam valendo</span>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            {sairam.map((j) => (
              <span key={j.id} className="chip row" style={{ gap: 6, paddingLeft: 4 }}>
                <Avatar id={j.avatar} nome={j.nome} size={24} />
                <ComMedalha id={j.id}><span className="s13">{j.nome}</span></ComMedalha>
                <span style={{ width: 7, height: 7, borderRadius: 4, background: corHex(cor(j.lado)), boxShadow: '0 0 0 1px #6b6b64' }} />
                {editavel && (
                  <button className="btn sm" style={{ height: 26, padding: '0 10px', fontSize: 12 }} onClick={() => voltar(j)} disabled={ocupado}>
                    Voltar
                  </button>
                )}
              </span>
            ))}
          </div>
        </div>
      )}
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
              <ComMedalha id={g.autorId}><span className="bold ellipsis" style={{ fontSize: 14 }}>Gol de {nome(g.autorId)}</span></ComMedalha>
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
          <h2 className="h2" style={{ fontSize: 18 }}>DEFESAS E TRAVES</h2>
          {defesas.map((d) => (
            <div key={d.id} className="item">
              <span style={{ width: 10, height: 10, borderRadius: 5, background: corHex(cor(d.lado)), boxShadow: '0 0 0 1px #4A4A45', flexShrink: 0 }} />
              <div className="col flex-1" style={{ minWidth: 0 }}>
                <ComMedalha id={d.jogadorId}><span className="bold ellipsis" style={{ fontSize: 14 }}>
                  {DEFESA_INFO[d.tipo].nome} · {nome(d.jogadorId)}
                </span></ComMedalha>
                <span className="small mut ellipsis">{cor(d.lado)} · +{DEFESA_INFO[d.tipo].pts} pts</span>
              </div>
              {editavel && (
                <button className="icon-btn" style={{ width: 36, height: 36 }} aria-label={`Apagar ${DEFESA_INFO[d.tipo].nome.toLowerCase()} de ${nome(d.jogadorId)}`} onClick={() => apagarDefesa(d)} disabled={ocupado}>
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
                    <ComMedalha id={sel.id} tam={20}><span className="ficha-nome">{sel.nome}</span></ComMedalha>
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
                    <div className="dois">
                      {lance('assist')}
                      {lance('trave')}
                    </div>
                    <div className="dois">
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
                    <button
                      className="btn sm"
                      onClick={() => {
                        setSubstituir(sel)
                        setSel(null)
                      }}
                      disabled={ocupado}
                    >
                      <IconTroca /> Substituir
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
              {emCampo
                .filter((j) => j.lado === assistDe.lado && j.id !== assistDe.id)
                .map((j) => (
                  <button key={j.id} className="jog-btn" onClick={() => registrarPorAssistencia(j.id)} disabled={ocupado}>
                    <ComMedalha id={j.id}><span className="bold ellipsis" style={{ maxWidth: '100%' }}>{j.nome}</span></ComMedalha>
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
              <ComMedalha id={autor.id} tam={20}><span className="cond" style={{ fontSize: 28 }}>{autor.nome.toUpperCase()}</span></ComMedalha>
              <span className="s13 mut">Quem deu a assistência?</span>
            </div>
            <div className="grid-2">
              {emCampo
                .filter((j) => j.lado === autor.lado && j.id !== autor.id)
                .map((j) => (
                  <button key={j.id} className="jog-btn" onClick={() => registrar(j.id)} disabled={ocupado}>
                    <ComMedalha id={j.id}><span className="bold ellipsis" style={{ maxWidth: '100%' }}>{j.nome}</span></ComMedalha>
                  </button>
                ))}
            </div>
            <button className="btn yel full" onClick={() => registrar(null)} disabled={ocupado}>Sem assistência</button>
            <div className="between">
              <button
                className="btn sm"
                style={{ background: 'transparent', color: 'var(--mut)' }}
                onClick={() => {
                  setSubstituir(autor)
                  setAutor(null)
                }}
              >
                Substituir {autor.nome}
              </button>
              <button className="btn sm" onClick={() => setAutor(null)}>Cancelar</button>
            </div>
          </div>
        </div>
      )}

      {/* Substituição: quem entra no lugar? */}
      {substituir && (
        <div className="sheet-bg" onClick={(e) => e.target === e.currentTarget && setSubstituir(null)}>
          <div className="card sheet col gap-12" role="dialog" aria-label={`Substituir ${substituir.nome}`}>
            <div className="row" style={{ gap: 12 }}>
              <Avatar id={substituir.avatar} nome={substituir.nome} size={44} />
              <div className="col flex-1" style={{ gap: 2, minWidth: 0 }}>
                <span className="kicker">Sai do {cor(substituir.lado)}</span>
                <ComMedalha id={substituir.id} tam={20}><span className="cond ellipsis" style={{ fontSize: 26, lineHeight: 1 }}>{substituir.nome.toUpperCase()}</span></ComMedalha>
              </div>
            </div>
            <span className="s13 mut">
              {temLance(substituir.id)
                ? 'Os lances que ele já fez continuam valendo. Quem entra?'
                : 'Quem entra no lugar?'}
            </span>
            <div className="grid-2" style={{ maxHeight: '42dvh', overflowY: 'auto' }}>
              {elenco
                .filter((p) => !naPartida.has(p.id))
                .map((p) => (
                  <button key={p.id} className="jog-btn" onClick={() => trocar(substituir, p.id)} disabled={ocupado}>
                    <ComMedalha id={p.id}><span className="bold ellipsis" style={{ maxWidth: '100%' }}>{p.nome}</span></ComMedalha>
                  </button>
                ))}
            </div>
            <div className="between">
              <button className="btn sm" style={{ background: 'transparent', color: 'var(--mut)' }} onClick={() => trocar(substituir, null)} disabled={ocupado}>
                Só tirar, sem substituto
              </button>
              <button className="btn sm" onClick={() => setSubstituir(null)}>Cancelar</button>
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
                    <ComMedalha id={p.id}><span className="bold ellipsis" style={{ maxWidth: '100%' }}>{p.nome}</span></ComMedalha>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
