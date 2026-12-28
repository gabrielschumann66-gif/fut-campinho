import Link from 'next/link'
import { ComMedalha } from '@/components/MedalhaDoNome'
import Avatar from '@/components/Avatar'
import Confirmados from '@/components/Confirmados'
import { Coroa, MiniCarta } from '@/components/Carta'
import ConfirmarPresenca from '@/components/ConfirmarPresenca'
import { logoDe } from '@/lib/config'
import { IconAssist, IconBola, IconCaixa, IconEngrenagem, IconEstrela, IconLivro, IconLocal, IconRelogio, IconSeta, IconTrofeu, IconUsuarios } from '@/components/icons'
import { IconeCargo } from '@/components/IconesCargo'
import { IconePosicao, NOME_POSICAO } from '@/components/IconesPosicao'
import { getConfig, getContexto, temporadaAtual } from '@/lib/dados'
import {
  PAPEL_LABEL,
  ddmm,
  diaSemana,
  hhmm,
  isAdmin,
  isFinanceiro,
  nivelOverall,
  nivelRodada,
  nomeExibicao,
  ordenarRanking,
  overall,
  primeiroNome,
  corHex,
  type Stats,
} from '@/lib/util'

export default async function Inicio() {
  const [{ supabase, perfil }, config] = await Promise.all([getContexto(), getConfig()])
  const temporada = temporadaAtual()

  // Agenda a rodada da semana e começa no horário (fim continua manual)
  await supabase.rpc('garantir_rodada')

  const [{ data: proxima }, { data: craque }, { data: ranking }] = await Promise.all([
    supabase
      .from('rodadas')
      .select('*, presencas(jogador_id, profiles(nome, apelido, avatar))')
      .in('status', ['agendada', 'em_andamento'])
      .order('data', { ascending: true })
      .limit(1)
      .maybeSingle(),
    supabase.from('v_craque_rodada').select('*').order('data', { ascending: false }).limit(1).maybeSingle(),
    supabase.from('v_ranking_temporada').select('*').eq('temporada', temporada),
  ])

  type Pres = { jogador_id: string; profiles: { nome: string; apelido: string | null; avatar: string | null } | null }
  const pres = (proxima?.presencas ?? []) as Pres[]
  const confirmados = pres.length
  const euConfirmado = pres.some((p) => p.jogador_id === perfil.id)

  const lista = ordenarRanking((ranking ?? []) as Stats[])
  const minhaPos = lista.findIndex((r) => r.jogador_id === perfil.id)
  const eu = minhaPos >= 0 ? lista[minhaPos] : null
  const meuOvr = overall(eu && eu.rodadas ? eu.pts / eu.rodadas : 0)
  const meuNivel = nivelOverall(meuOvr)
  const nivel = craque ? nivelRodada(craque.pts) : null
  const souCraque = !!craque && craque.jogador_id === perfil.id
  const admin = isAdmin(perfil.papel)
  const financeiro = isFinanceiro(perfil.papel)
  const gestao = [
    admin && { href: '/admin?aba=elenco', ic: <IconUsuarios size={22} />, rotulo: 'Jogadores' },
    admin && {
      href: perfil.papel === 'presidente' ? '/configurar' : '/admin?aba=config',
      ic: <IconEngrenagem size={22} />,
      rotulo: perfil.papel === 'presidente' ? 'Grupo e agenda' : 'Agenda e regras',
    },
    financeiro && { href: '/caixa', ic: <IconCaixa size={22} />, rotulo: 'Mensalidades' },
  ].filter(Boolean) as { href: string; ic: React.ReactNode; rotulo: string }[]

  // Jogo rolando agora: placar ao vivo na tela inicial
  const { data: jogo } =
    proxima?.status === 'em_andamento'
      ? await supabase.from('v_partida_placar').select('*').eq('rodada_id', proxima.id).eq('status', 'ao_vivo').order('numero', { ascending: false }).limit(1).maybeSingle()
      : { data: null }

  return (
    <main className="screen" style={{ gap: 22 }}>
      {/* Quem sou eu: nome e cargo com ícone */}
      <header className="row" style={{ gap: 12 }}>
        <Link href="/perfil" aria-label="Meu perfil" style={{ display: 'inline-flex' }}>
          <Avatar id={perfil.avatar} nome={nomeExibicao(perfil)} size={48} borda="var(--yel)" />
        </Link>
        <div className="col flex-1" style={{ gap: 5, minWidth: 0 }}>
          <span className="ola ellipsis">Fala, {primeiroNome(nomeExibicao(perfil))}</span>
          <span className="row" style={{ gap: 6 }}>
            <span className={`cargo ${perfil.papel}`}>
              <IconeCargo papel={perfil.papel} size={13} />
              {PAPEL_LABEL[perfil.papel]}
            </span>
            <span className="small mut ellipsis">{config.nome_grupo}</span>
          </span>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoDe(config)} alt={`Escudo do ${config.nome_grupo}`} width={44} height={44} style={{ objectFit: 'contain' }} />
      </header>

      <section className="bloco-yel col gap-12">
        {proxima ? (
          <>
            <span className="palavra-fundo" aria-hidden="true">{diaSemana(proxima.data)}</span>
            <div className="between">
              <span className="pill preta">
                {proxima.status === 'em_andamento' ? 'Rodada em andamento' : 'Próxima rodada'} · R{proxima.numero}
              </span>
            </div>
            <div className="col" style={{ marginTop: 6 }}>
              <span className="cond" style={{ fontSize: 60, lineHeight: 0.9, fontWeight: 900, letterSpacing: -1 }}>
                {diaSemana(proxima.data)} · {ddmm(proxima.data)}
              </span>
              <div className="info-chips" style={{ marginTop: 10 }}>
                <span><IconRelogio /> {hhmm(proxima.horario)}</span>
                {proxima.local && <span><IconLocal /> {proxima.local}</span>}
              </div>
            </div>
            <Confirmados
              lista={pres.map((p) => ({ id: p.jogador_id, nome: p.profiles ? nomeExibicao(p.profiles) : '?', avatar: p.profiles?.avatar ?? null }))}
              vagas={config.vagas}
            />
            <div className="barra" style={{ height: 8, background: 'rgba(0,0,0,.14)' }}>
              <div style={{ width: `${Math.min(100, (confirmados / config.vagas) * 100)}%`, background: '#0b0b0a' }} />
            </div>
            <ConfirmarPresenca
              rodadaId={proxima.id}
              jogadorId={perfil.id}
              confirmado={euConfirmado}
              lotado={confirmados >= config.vagas}
            />
          </>
        ) : (
          <div className="col gap-8">
            <span className="pill preta" style={{ alignSelf: 'flex-start' }}>Próxima rodada</span>
            <span className="cond" style={{ fontSize: 40, fontWeight: 900 }}>NENHUMA AGENDADA</span>
            {isAdmin(perfil.papel) && (
              <Link href="/partida" className="btn dark full">Começar rodada</Link>
            )}
          </div>
        )}
      </section>

      {jogo ? (
        <Link href={`/partida/${jogo.id}`} className="card placar">
          <div className="aba">Rodada {proxima?.numero} · Jogo {jogo.numero}</div>
          <div className="corpo">
            <div className="col" style={{ alignItems: 'center' }}>
              <span className="camisa" style={{ background: corHex(jogo.cor_a) }} />
              <span className="cond ellipsis" style={{ fontSize: 17, maxWidth: '100%' }}>{jogo.cor_a.toUpperCase()}</span>
            </div>
            <div className="col" style={{ alignItems: 'center', gap: 6 }}>
              <div className="gols">{jogo.gols_a}<b>:</b>{jogo.gols_b}</div>
              <span className="pill live"><span className="ao-vivo-dot" />AO VIVO</span>
            </div>
            <div className="col" style={{ alignItems: 'center' }}>
              <span className="camisa" style={{ background: corHex(jogo.cor_b) }} />
              <span className="cond ellipsis" style={{ fontSize: 17, maxWidth: '100%' }}>{jogo.cor_b.toUpperCase()}</span>
            </div>
          </div>
          <div className="base" />
        </Link>
      ) : (
        proxima?.status === 'em_andamento' && (
          <Link href="/partida" className="atalho" style={{ borderColor: 'rgba(253,98,1,.45)' }}>
            <span className="ao-vivo-dot" />
            <span className="flex-1 bold">Rodada rolando: ver jogos e placar</span>
            <span className="org"><IconSeta /></span>
          </Link>
        )
      )}

      {/* Craque da semana: sempre no Início. Quem ganhou vê o botão do story. */}
      {craque && nivel && (
        <section className="card craque-destaque col" style={{ padding: souCraque ? 18 : 14, gap: 14 }}>
          <Link href="/craque" className="row toque" style={{ gap: 14, color: 'var(--txt)' }}>
            <MiniCarta nivel={nivel} ovr={overall(craque.pts)} rotulo="MVP" largura={souCraque ? 84 : 68} avatar={craque.avatar} nome={craque.nome} />
            <div className="col gap-4 flex-1" style={{ minWidth: 0 }}>
              <span className="kicker ouro-txt row" style={{ gap: 5 }}>
                <Coroa size={14} cor="#f3d570" />
                {souCraque ? 'Você é o craque da semana' : 'Craque da semana'}
              </span>
              <ComMedalha id={craque.jogador_id} tam={20}><span className="cond ellipsis" style={{ fontSize: 26, lineHeight: 1 }}>{craque.nome.toUpperCase()}</span></ComMedalha>
              <span className="s13 mut">
                Rodada {craque.numero} · {craque.v} vit. · {craque.gols} gols · {craque.assist} assist.
              </span>
            </div>
            {!souCraque && <span style={{ color: '#f3d570' }}><IconSeta /></span>}
          </Link>
          {souCraque && (
            <Link href={`/craque/arte?rodada=${craque.rodada_id}`} className="btn yel full seta toque" style={{ height: 54, fontSize: 18 }}>
              Postar a arte no story
              <span className="bola" style={{ width: 42, height: 42 }}><IconSeta /></span>
            </Link>
          )}
        </section>
      )}

      {/* Minha carta, com os números da temporada em destaque */}
      <Link href="/perfil" className="card col toque" style={{ gap: 14, color: 'var(--txt)', borderColor: 'var(--yel-line)' }}>
        <div className="row" style={{ gap: 14 }}>
          <MiniCarta nivel={meuNivel} ovr={meuOvr} rotulo={perfil.posicao} largura={72} avatar={perfil.avatar} nome={nomeExibicao(perfil)} />
          <div className="col flex-1" style={{ gap: 6, minWidth: 0 }}>
            <span className="kicker">Meu perfil</span>
            <ComMedalha id={perfil.id} tam={20}><span className="cond ellipsis" style={{ fontSize: 26, lineHeight: 1 }}>{nomeExibicao(perfil).toUpperCase()}</span></ComMedalha>
            {NOME_POSICAO[perfil.posicao] && (
              <span className="pos-chip">
                <span className="ic"><IconePosicao pos={perfil.posicao} size={15} /></span>
                {NOME_POSICAO[perfil.posicao]}
              </span>
            )}
          </div>
          <span className="yel"><IconSeta /></span>
        </div>
        <div className="stats-ic">
          <div><span className="ic"><IconTrofeu size={18} /></span><b className="org">{minhaPos >= 0 ? `${minhaPos + 1}º` : '—'}</b><span>Ranking</span></div>
          <div><span className="ic"><IconEstrela size={18} /></span><b className="yel">{eu?.pts ?? 0}</b><span>Pontos</span></div>
          <div><span className="ic"><IconBola size={18} /></span><b>{eu?.gols ?? 0}</b><span>Gols</span></div>
          <div><span className="ic"><IconAssist size={18} /></span><b>{eu?.assist ?? 0}</b><span>Assist.</span></div>
        </div>
      </Link>

      {/* Gestão do cargo: só o que não tem outro caminho (Registrar jogo é o + laranja) */}
      {gestao.length > 0 && (
        <section className="col gap-8">
          <span className="kicker row" style={{ gap: 6 }}>
            <IconeCargo papel={perfil.papel} size={14} />
            {PAPEL_LABEL[perfil.papel]}
          </span>
          <div className="gestao" style={{ gridTemplateColumns: `repeat(${gestao.length}, minmax(0, 1fr))` }}>
            {gestao.map((g) => (
              <Link key={g.href} href={g.href} className="toque">
                <span className="ic">{g.ic}</span>
                {g.rotulo}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* O que não está na barra de baixo */}
      <div className="atalhos-2" style={{ gridTemplateColumns: financeiro ? '1fr' : '1fr 1fr' }}>
        <Link href="/regras" className="atalho toque">
          <span className="yel"><IconLivro size={18} /></span>
          Regras do grupo
        </Link>
        {!financeiro && (
          <Link href="/caixa" className="atalho toque">
            <span className="yel"><IconCaixa size={18} /></span>
            Caixa
          </Link>
        )}
      </div>
    </main>
  )
}
