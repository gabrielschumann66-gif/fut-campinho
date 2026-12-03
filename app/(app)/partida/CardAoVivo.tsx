'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { corHex } from '@/lib/util'

const DURACAO = 10 * 60 * 1000
const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

/** Jogo ao vivo na lista: o placar é o destaque; o tempo vai numa pílula pequena com pausar/retomar. */
export default function CardAoVivo({
  id,
  numero,
  corA,
  corB,
  golsA,
  golsB,
  iniciadaEm,
  pausadaEm,
  pausaMs,
  admin,
}: {
  id: number
  numero: number
  corA: string
  corB: string
  golsA: number
  golsB: number
  iniciadaEm: string | null
  pausadaEm: string | null
  pausaMs: number
  admin: boolean
}) {
  const router = useRouter()
  const [agora, setAgora] = useState(() => Date.now())
  const [ocupado, setOcupado] = useState(false)
  const pausado = !!pausadaEm

  useEffect(() => {
    if (pausado) return
    const t = setInterval(() => setAgora(Date.now()), 1000)
    return () => clearInterval(t)
  }, [pausado])

  const fim = pausadaEm ? new Date(pausadaEm).getTime() : agora
  const decorrido = iniciadaEm ? fim - new Date(iniciadaEm).getTime() - pausaMs : 0
  const esgotado = decorrido >= DURACAO

  async function pausarOuRetomar() {
    setOcupado(true)
    const supabase = createClient()
    const { error } = pausadaEm
      ? await supabase
          .from('partidas')
          .update({ pausada_em: null, pausa_ms: pausaMs + Math.max(0, Date.now() - new Date(pausadaEm).getTime()) })
          .eq('id', id)
      : await supabase.from('partidas').update({ pausada_em: new Date().toISOString() }).eq('id', id)
    setOcupado(false)
    if (!error) router.refresh()
  }

  return (
    <section className="card jg-vivo">
      <div className="between">
        <span className="row s13 bold org" style={{ gap: 6 }}>
          <span className="ao-vivo-dot" />
          AO VIVO · JOGO {numero}
        </span>
        {iniciadaEm && (
          <span className={`jg-pilula${pausado ? ' pausado' : ''}${esgotado ? ' esgotado' : ''}`} role="timer" aria-label="Tempo de jogo">
            <span className="num" suppressHydrationWarning>
              {esgotado ? `+${mmss(decorrido - DURACAO)}` : mmss(decorrido)}
            </span>
            {admin && (
              <button className={pausado ? 'play' : ''} onClick={pausarOuRetomar} disabled={ocupado} aria-label={pausado ? 'Retomar o relógio' : 'Pausar o relógio'}>
                {pausado ? (
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5Z" />
                  </svg>
                ) : (
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <rect x="5" y="4" width="5" height="16" rx="1.5" />
                    <rect x="14" y="4" width="5" height="16" rx="1.5" />
                  </svg>
                )}
              </button>
            )}
          </span>
        )}
      </div>
      <Link href={`/partida/${id}`} className="jg-placar" aria-label={`${corA} ${golsA} a ${golsB} ${corB}: abrir o jogo`}>
        <span className="time">
          <span className="camisa" style={{ background: corHex(corA) }} />
          <span className="cond ellipsis" style={{ fontSize: 18, maxWidth: '100%' }}>{corA.toUpperCase()}</span>
        </span>
        <span className="gols" aria-live="polite">
          {golsA}
          <b>:</b>
          {golsB}
        </span>
        <span className="time">
          <span className="camisa" style={{ background: corHex(corB) }} />
          <span className="cond ellipsis" style={{ fontSize: 18, maxWidth: '100%' }}>{corB.toUpperCase()}</span>
        </span>
      </Link>
      <Link href={`/partida/${id}`} className={`btn full toque ${admin ? 'org' : ''}`} style={{ height: 48 }}>
        {admin ? 'Abrir o jogo e marcar lances' : 'Ver o jogo'}
      </Link>
    </section>
  )
}
