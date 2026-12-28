import Link from 'next/link'
import { ComMedalha } from '@/components/MedalhaDoNome'
import Avatar from '@/components/Avatar'
import Carta, { Coroa } from '@/components/Carta'
import { IconUpload } from '@/components/icons'
import { carregarCraque } from '@/lib/craque'
import { getConfig, getContexto } from '@/lib/dados'
import { logoDe } from '@/lib/config'
import { FAIXA_RODADA, TIER, ddmm } from '@/lib/util'

const REGRA = {
  bronze: `Bronze: até ${FAIXA_RODADA.prata - 1} pts
na rodada`,
  prata: `Prata: de ${FAIXA_RODADA.prata} a ${FAIXA_RODADA.ouro - 1} pts
na rodada`,
  ouro: `Ouro: ${FAIXA_RODADA.ouro} pts ou mais
na rodada`,
}

export default async function Craque({ searchParams }: { searchParams: Promise<{ rodada?: string }> }) {
  const { rodada } = await searchParams
  const [{ supabase, perfil }, config] = await Promise.all([getContexto(), getConfig()])
  const dados = await carregarCraque(supabase, rodada ? Number(rodada) : undefined)

  if (!dados) {
    return (
      <main className="screen">
        <div className="col" style={{ alignItems: 'center', gap: 2 }}>
          <span className="kicker">Man of the Match</span>
          <h1 className="title" style={{ fontSize: 40 }}>Craque da rodada</h1>
        </div>
        <div className="vazio">O craque aparece quando a primeira rodada for encerrada.</div>
      </main>
    )
  }

  const { craque, nivel } = dados
  // Só quem ganhou o título vê o botão de postar a arte
  const souEu = craque.jogador_id === perfil.id
  const daSemana = dados.outrasRodadas[0]?.rodada_id === craque.rodada_id
  return (
    <main className="screen" style={{ alignItems: 'center' }}>
      <div className="col" style={{ alignItems: 'center', gap: 2 }}>
        <span className="kicker ouro-txt row" style={{ gap: 6 }}>
          <Coroa size={14} cor="#f3d570" />
          {souEu && daSemana ? 'Você é o craque da semana' : `Rodada ${craque.numero} · ${ddmm(craque.data)}`}
        </span>
        <h1 className="title" style={{ fontSize: 40 }}>{daSemana ? 'Craque da semana' : 'Craque da rodada'}</h1>
      </div>

      {/* Arte do story em destaque logo no topo, só para quem ganhou: é ela que vai pro Instagram */}
      {souEu && (
      <Link
        href={`/craque/arte?rodada=${craque.rodada_id}`}
        className="card row"
        style={{ width: '100%', gap: 14, padding: 12, borderColor: 'var(--yel-line)', background: 'linear-gradient(135deg, var(--yel-soft), var(--card) 70%)', color: 'var(--txt)', textDecoration: 'none' }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/craque/arte/imagem?rodada=${craque.rodada_id}`}
          alt=""
          width={64}
          height={114}
          style={{ width: 64, height: 114, borderRadius: 10, objectFit: 'cover', background: '#070706', flexShrink: 0, boxShadow: '0 6px 16px rgba(0,0,0,.45)' }}
        />
        <span className="col flex-1" style={{ gap: 8, minWidth: 0 }}>
          <span className="col" style={{ gap: 2 }}>
            <span className="kicker" style={{ color: 'var(--yel)' }}>Arte pronta</span>
            <span className="cond" style={{ fontSize: 24, lineHeight: 1 }}>POSTE NO SEU STORY</span>
            <span className="small mut">Nada de print: a arte oficial do craque já está pronta.</span>
          </span>
          <span className="btn yel seta full" style={{ height: 46 }}>
            Ver e compartilhar
            <span className="bola" aria-hidden="true">
              <IconUpload size={18} />
            </span>
          </span>
        </span>
      </Link>
      )}

      <Carta
        avatar={craque.avatar}
        logo={logoDe(config)}
        nivel={nivel}
        ovr={dados.ovr}
        posicao={dados.posicao}
        nome={craque.nome}
        mvp={dados.titulos}
        stats={[
          { k: 'GOL', v: craque.gols },
          { k: 'AST', v: craque.assist },
          { k: 'VIT', v: craque.v },
          { k: 'DEF', v: (craque.defesas ?? 0) + (craque.defesas_gol ?? 0) },
          { k: 'PTS', v: craque.pts },
          { k: 'MÉD', v: dados.mediaFmt },
        ]}
        versoTitulo="HISTÓRICO"
        verso={[
          { k: 'Títulos de craque', v: dados.titulos },
          { k: 'Média de pts/rodada', v: dados.mediaFmt },
          { k: 'Melhor rodada', v: `${dados.melhor} pts` },
          { k: 'Rodadas jogadas', v: dados.rodadasJogadas },
          { k: 'Overall', v: dados.ovr },
        ]}
      />

      <div className="card tight between" style={{ width: '100%', padding: '12px 14px' }}>
        <div className="col">
          <span className="small mut">Pontos na rodada · {TIER[nivel].label}</span>
          <span className="cond" style={{ fontSize: 24 }}>{craque.pts} pts</span>
        </div>
        <span className="small mut" style={{ textAlign: 'right', whiteSpace: 'pre-line' }}>{REGRA[nivel]}</span>
      </div>

      {/* Craques de cada rodada: tocar abre o daquela rodada */}
      {dados.outrasRodadas.length > 1 && (
        <section className="col gap-8" style={{ width: '100%' }}>
          <div className="between">
            <h2 className="h2">Craques de cada rodada</h2>
            <span className="small mut">{dados.outrasRodadas.length} rodadas</span>
          </div>
          <div className="trilho">
            {dados.outrasRodadas.map((r) => (
              <Link
                key={r.rodada_id}
                href={`/craque?rodada=${r.rodada_id}`}
                className={`cq-rod toque${r.rodada_id === craque.rodada_id ? ' on' : ''}`}
                aria-current={r.rodada_id === craque.rodada_id ? 'true' : undefined}
              >
                <span className="cq-num">R{r.numero}</span>
                <Avatar id={r.avatar} nome={r.nome} size={44} />
                <ComMedalha id={r.jogador_id} tam={13}><b className="ellipsis">{r.nome.split(' ')[0]}</b></ComMedalha>
                <span>{r.pts} pts</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {dados.podio.length > 1 && (
        <section className="col gap-8" style={{ width: '100%' }}>
          <h2 className="h2">Pódio da rodada {craque.numero}</h2>
          {dados.podio.map((p, i) => (
            <Link key={p.jogador_id} href={`/perfil?id=${p.jogador_id}`} className="item toque">
              <span className={`medalha metal-${i + 1}`}>{i + 1}</span>
              <Avatar id={p.avatar} nome={p.nome} size={38} />
              <ComMedalha id={p.jogador_id} className="flex-1"><span className="ellipsis" style={{ fontWeight: 600 }}>{p.nome}</span></ComMedalha>
              <span className="cond" style={{ fontSize: 20 }}>
                {p.pts}
                <span className="small mut" style={{ fontFamily: 'var(--font-body)', fontWeight: 500 }}> pts</span>
              </span>
            </Link>
          ))}
        </section>
      )}
    </main>
  )
}
