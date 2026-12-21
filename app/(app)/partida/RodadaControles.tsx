'use client'

import { confirmar } from '@/components/Confirmar'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { erroMsg } from '@/lib/util'

/**
 * Finalizar e Resetar a rodada, lado a lado e sempre com confirmação.
 * Resetar desfaz o início (volta para agendada) ou reabre a última rodada finalizada.
 */
export default function RodadaControles({
  rodadaId,
  numero,
  status,
  temAoVivo,
  jogos,
}: {
  rodadaId: number
  numero: number
  status: 'em_andamento' | 'encerrada'
  temAoVivo: boolean
  jogos: number
}) {
  const router = useRouter()
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  async function finalizar() {
    const msg =
      jogos === 0
        ? `A Rodada ${numero} não tem nenhum jogo registrado.\n\nFinalizar assim marca a semana como sem futebol: não conta rodada nem sai aviso de craque.`
        : `Finalizar a Rodada ${numero} com ${jogos} ${jogos === 1 ? 'jogo' : 'jogos'}?\n\nO ranking fecha e sai o craque da rodada.`
    if (!(await confirmar(msg, { acao: "Finalizar rodada", perigo: true }))) return
    setOcupado(true)
    setErro(null)
    const { error } = await createClient().from('rodadas').update({ status: 'encerrada' }).eq('id', rodadaId)
    setOcupado(false)
    if (error) return setErro(erroMsg(error))
    router.refresh()
  }

  async function resetar() {
    const msg =
      status === 'encerrada'
        ? `Reabrir a Rodada ${numero}?\n\n${jogos ? 'Ela volta para "em andamento" com os jogos e gols que já tem.' : 'Ela volta para "agendada", com as presenças confirmadas.'}`
        : `Resetar a Rodada ${numero}?\n\nEla volta para "agendada", como antes de tocar em Iniciar. As presenças continuam.`
    if (!(await confirmar(msg, { acao: status === "encerrada" ? "Reabrir rodada" : "Resetar rodada" }))) return
    setOcupado(true)
    setErro(null)
    setAviso(null)
    const { data, error } = await createClient().rpc('resetar_rodada', { p_id: rodadaId })
    setOcupado(false)
    if (error) return setErro(erroMsg(error))
    setAviso(data === 'em_andamento' ? 'Rodada reaberta.' : 'Rodada de volta para agendada.')
    router.refresh()
  }

  return (
    <section className="card col gap-10">
      <span className="kicker">Controle da rodada</span>
      {status === 'em_andamento' ? (
        <div className="grid-2">
          <button className="btn" disabled={ocupado} onClick={resetar}>
            Resetar rodada
          </button>
          <button className="btn org" disabled={ocupado || temAoVivo} onClick={finalizar}>
            Finalizar rodada
          </button>
        </div>
      ) : (
        <button className="btn full" disabled={ocupado} onClick={resetar}>
          Resetar rodada (reabrir)
        </button>
      )}
      <span className="small mut">
        {status === 'em_andamento'
          ? temAoVivo
            ? 'Encerre o jogo ao vivo antes de finalizar a rodada.'
            : 'Resetar só funciona enquanto a rodada não tem jogos. Finalizada por engano? Dá para reabrir depois.'
          : 'Finalizou por engano? Reabra a rodada. Nada se perde: jogos e presenças continuam.'}
      </span>
      {aviso && <span className="s13 yel" role="status">{aviso}</span>}
      {erro && <span className="erro" role="alert">{erro}</span>}
    </section>
  )
}
