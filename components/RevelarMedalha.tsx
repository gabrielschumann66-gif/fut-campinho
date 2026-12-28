'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import Avatar from '@/components/Avatar'
import Medalha from '@/components/Medalha'
import { MEDALHAS, type Lugar } from '@/lib/medalhas'
import { primeiroNome } from '@/lib/util'

/**
 * Abre sozinha na primeira vez que o jogador do top 3 entra no app depois que a temporada vira.
 * Começa fechada ("?") e só mostra a medalha no toque. Aparece uma vez por temporada em cada aparelho.
 */
export default function RevelarMedalha({
  jogadorId,
  nome,
  avatar,
  temporada,
  lugar,
  numeros,
}: {
  jogadorId: string
  nome: string
  avatar?: string | null
  temporada: number
  lugar: Lugar
  numeros: { pts: number; v: number; gols: number; assist: number }
}) {
  const chave = `medalha-vista:${jogadorId}:${temporada}`
  const [etapa, setEtapa] = useState<'nada' | 'fechada' | 'aberta'>('nada')

  useEffect(() => {
    try {
      if (!localStorage.getItem(chave)) setEtapa('fechada')
    } catch {
      // Sem armazenamento não dá para saber se já viu: melhor não abrir toda vez
    }
  }, [chave])

  if (etapa === 'nada') return null

  function revelar() {
    localStorage.setItem(chave, '1')
    setEtapa('aberta')
  }

  if (etapa === 'fechada') {
    return (
      <div className="med-tela t0" role="dialog" aria-modal="true" aria-label={`Fim da temporada ${temporada}`}>
        <span className="med-lugar mut">Fim da temporada {temporada}</span>
        <b className="med-nome med-chamada">{primeiroNome(nome)}, você ganhou uma medalha</b>
        <button type="button" className="med-misterio" onClick={revelar} aria-label="Revelar medalha">
          <Medalha misterio size={200} />
        </button>
        <button type="button" className="btn yel" autoFocus onClick={revelar}>Revelar medalha</button>
      </div>
    )
  }

  return (
    <div className={`med-tela rv t${lugar}`} role="dialog" aria-modal="true" aria-label={`${nome}, medalha ${MEDALHAS[lugar]}`}>
      <span className="rv-raios" aria-hidden="true" />
      <span className="rv-topo">Temporada {temporada}</span>
      <div className="rv-heroi">
        <span className={`rv-foto metal-${lugar}`}>
          <Avatar id={avatar} nome={nome} size={190} />
        </span>
        <span className="rv-medalha">
          <Medalha lugar={lugar} size={104} />
        </span>
      </div>
      <b className="med-nome">{MEDALHAS[lugar]}</b>
      <span className="rv-quem">
        <b>{nome}</b> · {lugar}º lugar
      </span>
      <div className="rv-placar">
        <div className="rv-pts">
          <b>{numeros.pts}</b>
          <span>pontos</span>
        </div>
        <dl>
          {(
            [
              ['Vitórias', numeros.v],
              ['Gols', numeros.gols],
              ['Assist.', numeros.assist],
            ] as const
          ).map(([k, v]) => (
            <div key={k}>
              <dd>{v}</dd>
              <dt>{k}</dt>
            </div>
          ))}
        </dl>
      </div>
      <div className="rv-acoes">
        <Link href="/perfil" className="btn yel full" onClick={() => setEtapa('nada')}>Ver no meu perfil</Link>
        <button type="button" className="med-pular" onClick={() => setEtapa('nada')}>Continuar</button>
      </div>
    </div>
  )
}
