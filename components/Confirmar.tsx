'use client'

import { useEffect, useState } from 'react'

/**
 * Confirmação dentro do app, no lugar do confirm() do navegador
 * (que em alguns celulares, com o app instalado, não aparece e o botão parece não fazer nada).
 *
 * Uso: if (!(await confirmar('Finalizar a rodada?'))) return
 * Primeira linha vira o título; o resto, a explicação.
 */
type Pedido = { texto: string; acao?: string; perigo?: boolean; responder: (ok: boolean) => void }
let abrir: ((p: Pedido) => void) | null = null

export function confirmar(texto: string, opcoes: { acao?: string; perigo?: boolean } = {}): Promise<boolean> {
  return new Promise((responder) => {
    if (!abrir) return responder(window.confirm(texto))
    abrir({ texto, ...opcoes, responder })
  })
}

export default function Confirmacao() {
  const [pedido, setPedido] = useState<Pedido | null>(null)

  useEffect(() => {
    abrir = setPedido
    return () => {
      abrir = null
    }
  }, [])

  if (!pedido) return null
  const [titulo, ...resto] = pedido.texto.split('\n')
  const corpo = resto.join('\n').trim()
  const fechar = (ok: boolean) => {
    pedido.responder(ok)
    setPedido(null)
  }

  return (
    <div className="sheet-bg" style={{ zIndex: 70 }} onClick={(e) => e.target === e.currentTarget && fechar(false)}>
      <div className="card sheet col gap-16" role="alertdialog" aria-modal="true" aria-label={titulo}>
        <div className="col gap-6">
          <span className="cond" style={{ fontSize: 26, lineHeight: 1.05 }}>{titulo}</span>
          {corpo && <span className="s13 mut" style={{ whiteSpace: 'pre-line', lineHeight: 1.45 }}>{corpo}</span>}
        </div>
        <div className="col gap-8">
          <button className={`btn full ${pedido.perigo ? 'org' : 'yel'}`} style={{ height: 52 }} onClick={() => fechar(true)} autoFocus>
            {pedido.acao ?? 'Confirmar'}
          </button>
          <button className="btn full" onClick={() => fechar(false)}>
            Cancelar
          </button>
        </div>
      </div>
    </div>
  )
}
