'use client'

import { confirmar } from '@/components/Confirmar'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { erroMsg } from '@/lib/util'

/**
 * Semana sem futebol: a rodada não acontece e não gasta número (a próxima herda o número).
 * Sem aviso de início nem de craque. Dá para desfazer enquanto não houver rodada depois.
 */
export default function SemFutebol({ rodadaId, quando, desfazer }: { rodadaId: number; quando: string; desfazer?: boolean }) {
  const router = useRouter()
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function agir() {
    const msg = desfazer
      ? `Desfazer o "sem futebol" de ${quando}?\n\nEla volta a ser a próxima rodada, com as presenças confirmadas.`
      : `Sem futebol ${quando}?\n\nA rodada não conta, ninguém recebe aviso de início ou de craque e a numeração segue na semana seguinte.`
    if (!(await confirmar(msg, { acao: desfazer ? 'Desfazer' : 'Sem futebol nesta semana', perigo: !desfazer }))) return
    setOcupado(true)
    setErro(null)
    const { error } = await createClient().rpc(desfazer ? 'desfazer_pular_semana' : 'pular_semana', { p_id: rodadaId })
    setOcupado(false)
    if (error) return setErro(erroMsg(error))
    router.replace('/partida')
    router.refresh()
  }

  return (
    <div className="col gap-4">
      <button className="btn full" disabled={ocupado} onClick={agir}>
        {ocupado ? 'Salvando…' : desfazer ? 'Desfazer: vai ter futebol' : 'Sem futebol nesta semana'}
      </button>
      {erro && <span className="erro" role="alert">{erro}</span>}
    </div>
  )
}
