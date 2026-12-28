'use client'

import Link from 'next/link'
import { useState } from 'react'
import Avatar, { molduraDe } from '@/components/Avatar'
import Medalha from '@/components/Medalha'
import { type Lugar } from '@/lib/medalhas'
import { PONTOS, primeiroNome, type Stats } from '@/lib/util'

export default function RankingView({
  meuId,
  temporada,
  dia,
  medalhas,
  dias,
  zeraEm,
  subTemporada,
  subDia,
}: {
  meuId: string
  temporada: Stats[]
  dia: Stats[]
  medalhas: Record<string, Lugar>
  dias: number
  zeraEm: string
  subTemporada: string
  subDia: string
}) {
  const [aba, setAba] = useState<'T' | 'D'>('T')
  const rows = aba === 'T' ? temporada : dia
  const podio = [
    { r: rows[1], i: 1, h: 88 },
    { r: rows[0], i: 0, h: 116 },
    { r: rows[2], i: 2, h: 74 },
  ]

  return (
    <main className="screen">
      <div className="between" style={{ alignItems: 'flex-end' }}>
        <h1 className="title">Ranking</h1>
        <span className="s13 mut">{aba === 'T' ? subTemporada : subDia}</span>
      </div>

      <div className="seg" role="tablist">
        <button role="tab" aria-selected={aba === 'T'} className={aba === 'T' ? 'on' : ''} onClick={() => setAba('T')}>
          Temporada
        </button>
        <button role="tab" aria-selected={aba === 'D'} className={aba === 'D' ? 'on' : ''} onClick={() => setAba('D')}>
          Última rodada
        </button>
      </div>

      {aba === 'T' && (
        <div className="rk-fim">
          <span className="s13"><b>{dias === 0 ? 'Zera hoje' : dias === 1 ? 'Falta 1 dia' : `Faltam ${dias} dias`}</b> para a medalha</span>
          <span className="small mut">Zera em {zeraEm}</span>
        </div>
      )}

      <div className="podio">
            {podio.map(({ r, i, h }) =>
              r ? (
                <Link key={i} href={`/perfil?id=${r.jogador_id}`} className="p">
                  <span style={{ marginTop: i === 0 ? 22 : 0 }}>
                    <Avatar id={r.avatar} nome={r.nome} size={i === 0 ? 66 : 56} moldura={molduraDe(i)} />
                  </span>
                  <span className="col" style={{ alignItems: 'center', gap: 2, maxWidth: '100%', marginTop: 4 }}>
                    {aba === 'T' && <span className={`rk-lugar l${i + 1}`}>{i + 1}º lugar</span>}
                    <span className="bold ellipsis" style={{ fontSize: i === 0 ? 17 : 15, maxWidth: '100%' }}>{primeiroNome(r.nome)}</span>
                  </span>
                  <div className={`caixa metal-${i + 1}${i === 0 ? ' c1' : ''}`} style={{ height: h }}>
                    {/* Na temporada, a medalha em disputa ocupa o bloco; a posição fica em cima do nome */}
                    {aba === 'T' ? (
                      <Medalha lugar={(i + 1) as Lugar} size={i === 0 ? 54 : 40} />
                    ) : (
                      <span className="n" style={i === 0 ? { fontSize: 48 } : undefined}>{i + 1}º</span>
                    )}
                    <span className="pt">{r.pts} PTS</span>
                  </div>
                </Link>
              ) : (
                <div key={i} className="p" aria-label={`${i + 1}º lugar a definir`}>
                  <span style={{ marginTop: i === 0 ? 22 : 0 }}>
                    <span className="avatar" style={{ width: i === 0 ? 66 : 56, height: i === 0 ? 66 : 56, fontSize: NaN, color: 'var(--mut)', boxShadow: 'inset 0 0 0 1.5px var(--line)', background: 'var(--card)' }} aria-hidden="true">?</span>
                  </span>
                  <span className="bold mut" style={{ fontSize: 14, marginTop: 4 }}>A definir</span>
                  <div className={`caixa metal-${i + 1}${i === 0 ? ' c1' : ''}`} style={{ height: h, opacity: 0.55 }}>
                    <span className="n" style={i === 0 ? { fontSize: 48 } : undefined}>{i + 1}º</span>
                    <span className="pt">— PTS</span>
                  </div>
                </div>
              ),
            )}
      </div>

      {rows.length === 0 ? (
        <div className="vazio">{aba === 'T' ? 'A temporada começa na próxima rodada. O pódio sai depois do primeiro jogo registrado.' : 'Nenhuma rodada encerrada ainda.'}</div>
      ) : (
        <>
          <div className="card flat" style={{ padding: '6px 10px', borderRadius: 20 }}>
            <div className="tabela-row head">
              <span>#</span>
              <span>Jogador</span>
              <span>V</span>
              <span>D</span>
              <span>G</span>
              <span>A</span>
              <span>PTS</span>
            </div>
            {rows.map((r, i) => (
              <Link key={r.jogador_id} href={`/perfil?id=${r.jogador_id}`} className={`tabela-row${r.jogador_id === meuId ? ' eu' : ''}`}>
                <span className={`bold ${r.jogador_id === meuId ? 'yel' : 'mut'}`}>{i + 1}</span>
                <span className="row" style={{ gap: 7, minWidth: 0 }}>
                  <Avatar id={r.avatar} nome={r.nome} size={26} moldura={molduraDe(i)} />
                  <span className="ellipsis" style={{ fontWeight: 600 }}>{r.nome}</span>
                  {medalhas[r.jogador_id] && (
                    <span style={{ margin: '0 -8px 0 -3px', flexShrink: 0 }}>
                      <Medalha lugar={medalhas[r.jogador_id]} size={16} />
                    </span>
                  )}
                </span>
                <span>{r.v}</span>
                <span className="mut">{r.d}</span>
                <span>{r.gols}</span>
                <span>{r.assist}</span>
                <span className="cond yel" style={{ fontSize: 18 }}>{r.pts}</span>
              </Link>
            ))}
          </div>
        </>
      )}
      <span className="small mut center">
        Gol +{PONTOS.gol} · Assist. +{PONTOS.assist} · Vitória +{PONTOS.vitoria} · Empate +{PONTOS.empate} · Defesa +{PONTOS.defesa} · Def. goleiro +{PONTOS.goleiro} · Trave +{PONTOS.trave} · Sebo {PONTOS.sebo} · Mão {PONTOS.mao}
      </span>
    </main>
  )
}
