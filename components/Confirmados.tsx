'use client'

import { useState } from 'react'
import Avatar from '@/components/Avatar'

type Conf = { id: string; nome: string; avatar: string | null }

/** Avatares dos confirmados no card amarelo: 5 empilhados + "+N"; o "+N" abre todos. */
export default function Confirmados({ lista, vagas }: { lista: Conf[]; vagas: number }) {
  const [aberto, setAberto] = useState(false)
  const total = lista.length
  const anel = { borderRadius: '50%', boxShadow: '0 0 0 2.5px #fde819', display: 'inline-flex' } as const

  return (
    <div className="between" style={{ marginTop: 4, alignItems: aberto ? 'flex-start' : 'center', gap: 10 }}>
      {total === 0 ? (
        <span style={{ fontSize: 14, fontWeight: 700, opacity: 0.7 }}>Ninguém confirmou ainda</span>
      ) : aberto ? (
        <div className="conf-todos" role="list" aria-label={`${total} confirmados`}>
          {lista.map((p) => (
            <span key={p.id} role="listitem" title={p.nome} style={anel}>
              <Avatar id={p.avatar} nome={p.nome} size={34} />
            </span>
          ))}
          <button className="conf-mais" onClick={() => setAberto(false)} aria-label="Recolher confirmados" aria-expanded>
            −
          </button>
        </div>
      ) : (
        <div className="row" style={{ gap: 0 }}>
          {lista.slice(0, 5).map((p, n) => (
            <span key={p.id} title={p.nome} style={{ ...anel, marginLeft: n ? -9 : 0 }}>
              <Avatar id={p.avatar} nome={p.nome} size={30} />
            </span>
          ))}
          {total > 5 && (
            <button className="conf-mais" style={{ marginLeft: -9 }} onClick={() => setAberto(true)} aria-label={`Ver todos os ${total} confirmados`} aria-expanded={false}>
              +{total - 5}
            </button>
          )}
        </div>
      )}
      <span style={{ flexShrink: 0 }}>
        <span className="cond" style={{ fontSize: 30, fontWeight: 900 }}>{total}</span>
        <span className="cond" style={{ fontSize: 20, opacity: 0.5 }}>/{vagas}</span>
      </span>
    </div>
  )
}
