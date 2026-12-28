'use client'

import { useEffect, useState } from 'react'
import Medalha from '@/components/Medalha'
import { LUGARES, MEDALHAS, type Lugar } from '@/lib/medalhas'

/** Medalhas que o jogador já ganhou (quem não tem nenhuma não vê a seção). Tocar abre em tela cheia. */
export default function Medalhas({ conquistadas }: { conquistadas: { temporada: number; lugar: Lugar }[] }) {
  const [aberta, setAberta] = useState<Lugar | null>(null)
  const temporadas = (lugar: Lugar) => conquistadas.filter((c) => c.lugar === lugar).map((c) => c.temporada).sort((a, b) => a - b)
  const quando = (ts: number[]) => `${ts.length === 1 ? 'Temporada' : 'Temporadas'} ${ts.join(', ')}`

  useEffect(() => {
    if (!aberta) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAberta(null)
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [aberta])

  if (!conquistadas.length) return null
  return (
    <section className="card pf-medalhas">
      <h2 className="h2">Medalhas</h2>
      {LUGARES.filter((l) => temporadas(l).length).map((lugar) => {
        const ts = temporadas(lugar)
        return (
          <button key={lugar} type="button" className={`pf-med t${lugar}`} onClick={() => setAberta(lugar)}>
            <Medalha lugar={lugar} size={72} vezes={ts.length > 1 ? ts.length : 0} />
            <span className="col" style={{ gap: 4, minWidth: 0 }}>
              <b>{MEDALHAS[lugar]}</b>
              <span className="s13">{lugar}º lugar</span>
              <span className="s13 mut">{quando(ts)}</span>
            </span>
          </button>
        )
      })}

      {aberta && (
        <div className={`med-tela t${aberta}`} role="dialog" aria-modal="true" aria-label={`Medalha ${MEDALHAS[aberta]}`} onClick={() => setAberta(null)}>
          <div className="med-pop">
            <Medalha lugar={aberta} size={230} vezes={temporadas(aberta).length > 1 ? temporadas(aberta).length : 0} />
          </div>
          <b className="med-nome">{MEDALHAS[aberta]}</b>
          <span className="med-lugar">{aberta}º lugar</span>
          <span className="mut">{quando(temporadas(aberta))}</span>
          <button type="button" className="btn" autoFocus onClick={() => setAberta(null)}>Fechar</button>
        </div>
      )}
    </section>
  )
}
