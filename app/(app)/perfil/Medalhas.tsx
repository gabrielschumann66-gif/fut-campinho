'use client'

import { useEffect, useState } from 'react'
import Medalha from '@/components/Medalha'
import { LUGARES, MEDALHAS, type Lugar } from '@/lib/medalhas'

/** Medalhas do jogador. Tocar numa delas abre em tela cheia (as que faltam aparecem em cores, para dar vontade). */
export default function Medalhas({ conquistadas }: { conquistadas: { temporada: number; lugar: Lugar }[] }) {
  const [aberta, setAberta] = useState<Lugar | null>(null)
  const temporadas = (lugar: Lugar) => conquistadas.filter((c) => c.lugar === lugar).map((c) => c.temporada).sort((a, b) => a - b)

  useEffect(() => {
    if (!aberta) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAberta(null)
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [aberta])

  const ts = aberta ? temporadas(aberta) : []
  return (
    <section className="card pf-medalhas">
      <div className="between">
        <h2 className="h2">Medalhas</h2>
        <span className="small mut">Top 3 da temporada</span>
      </div>
      <div className="pf-meds">
        {LUGARES.map((lugar) => {
          const t = temporadas(lugar)
          return (
            <button key={lugar} type="button" className={t.length ? `on t${lugar}` : ''} onClick={() => setAberta(lugar)}>
              <Medalha lugar={lugar} size={104} vezes={t.length} apagada={!t.length} />
              <b>{MEDALHAS[lugar]}</b>
              <span>{t.length === 0 ? `${lugar}º lugar` : t.length === 1 ? `Temporada ${t[0]}` : `${t.length} vezes`}</span>
            </button>
          )
        })}
      </div>

      {aberta && (
        <div className={`med-tela t${aberta}`} role="dialog" aria-modal="true" aria-label={`Medalha ${MEDALHAS[aberta]}`} onClick={() => setAberta(null)}>
          <div className="med-pop">
            <Medalha lugar={aberta} size={310} vezes={ts.length} />
          </div>
          <b className="med-nome">{MEDALHAS[aberta]}</b>
          <span className="med-lugar">{aberta}º lugar da temporada</span>
          <span className="mut">
            {ts.length === 0 ? 'Ainda não conquistada' : `Conquistada ${ts.length === 1 ? 'na temporada' : 'nas temporadas'} ${ts.join(', ')}`}
          </span>
          <button type="button" className="btn" autoFocus onClick={() => setAberta(null)}>Fechar</button>
        </div>
      )}
    </section>
  )
}
