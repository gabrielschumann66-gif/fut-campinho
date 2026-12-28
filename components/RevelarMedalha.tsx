'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import Medalha from '@/components/Medalha'
import { MEDALHAS, type Lugar } from '@/lib/medalhas'

/**
 * Abre sozinha na primeira vez que o jogador do top 3 entra no app depois que a temporada vira.
 * Começa fechada ("?") e só mostra a medalha no toque. Aparece uma vez por temporada em cada aparelho.
 */
export default function RevelarMedalha({ jogadorId, nome, temporada, lugar, pts }: { jogadorId: string; nome: string; temporada: number; lugar: Lugar; pts: number }) {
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
        <b className="med-nome med-chamada">{nome}, você ganhou uma medalha</b>
        <button type="button" className="med-misterio" onClick={revelar} aria-label="Revelar medalha">
          <Medalha misterio size={200} />
        </button>
        <button type="button" className="btn yel" autoFocus onClick={revelar}>Revelar medalha</button>
      </div>
    )
  }

  return (
    <div className={`med-tela t${lugar}`} role="dialog" aria-modal="true" aria-label={`Medalha ${MEDALHAS[lugar]}`}>
      <div className="med-pop">
        <Medalha lugar={lugar} size={230} />
      </div>
      <b className="med-nome">{MEDALHAS[lugar]}</b>
      <span className="med-lugar">{lugar}º lugar da temporada {temporada}</span>
      <span className="mut">{pts} pontos</span>
      <span className="mut">Ela já está ao lado do seu nome no app</span>
      <Link href="/perfil" className="btn yel" onClick={() => setEtapa('nada')}>Ver no meu perfil</Link>
      <button type="button" className="med-pular" onClick={() => setEtapa('nada')}>Continuar</button>
    </div>
  )
}
