'use client'

import { createContext, useContext } from 'react'
import Medalha from '@/components/Medalha'
import type { Lugar } from '@/lib/medalhas'

const Medalhas = createContext<Record<string, Lugar>>({})

/** Quem tem medalha hoje (top 3 da temporada passada). Fica no layout e vale para todas as telas. */
export function MedalhasProvider({ medalhas, children }: { medalhas: Record<string, Lugar>; children: React.ReactNode }) {
  return <Medalhas.Provider value={medalhas}>{children}</Medalhas.Provider>
}

/** Envolve o nome do jogador e põe a medalha dele ao lado, se tiver. Use em toda lista ou box com nome. */
export function ComMedalha({ id, tam = 16, className = '', children }: { id?: string | null; tam?: number; className?: string; children: React.ReactNode }) {
  const lugar = useContext(Medalhas)[id ?? '']
  return (
    <span className={`com-med ${className}`}>
      {children}
      {lugar && <Medalha lugar={lugar} size={tam} />}
    </span>
  )
}
