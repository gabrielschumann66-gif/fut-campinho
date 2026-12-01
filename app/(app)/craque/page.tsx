import Link from 'next/link'
import Carta from '@/components/Carta'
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
  const [{ supabase }, config] = await Promise.all([getContexto(), getConfig()])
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
  return (
    <main className="screen" style={{ alignItems: 'center' }}>
      <div className="col" style={{ alignItems: 'center', gap: 2 }}>
        <span className="kicker">Man of the Match · Rodada {craque.numero} · {ddmm(craque.data)}</span>
        <h1 className="title" style={{ fontSize: 40 }}>Craque da rodada</h1>
      </div>

      {/* Arte do story em destaque logo no topo: é ela que vai pro Instagram, não o print da tela */}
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

      <Link href={`/craque/arte?rodada=${craque.rodada_id}`} className="btn yel full" style={{ height: 52 }}>
        <IconUpload />
        Gerar arte para o Story
      </Link>

      {dados.outrasRodadas.length > 1 && (
        <div className="col gap-8" style={{ width: '100%' }}>
          <h2 className="h2">Outras rodadas</h2>
          <div className="chips">
            {dados.outrasRodadas.map((r) => (
              <Link
                key={r.rodada_id}
                href={`/craque?rodada=${r.rodada_id}`}
                className={`chip${r.rodada_id === craque.rodada_id ? ' on' : ''}`}
                style={{ display: 'inline-flex', alignItems: 'center' }}
              >
                R{r.numero} · {ddmm(r.data)}
              </Link>
            ))}
          </div>
        </div>
      )}
    </main>
  )
}
