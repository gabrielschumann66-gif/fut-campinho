'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ativarAvisos, desativarAvisos, estadoAvisos, type EstadoAvisos } from '@/lib/push'
import { erroMsg } from '@/lib/util'

const TEXTO: Record<EstadoAvisos, string> = {
  ligado: 'Avisos ligados neste celular.',
  desligado: 'Receba o apito inicial e o fim da rodada no celular.',
  bloqueado: 'Os avisos estão bloqueados. Libere nas configurações do celular, em Notificações.',
  'precisa-instalar': 'No iPhone, os avisos só funcionam com o app instalado na tela de início.',
  'sem-suporte': 'Este navegador não recebe avisos. Abra pelo app instalado no Chrome ou Safari.',
}

/** Ligar/desligar os avisos deste celular. `teste` mostra o botão de aviso de teste (capitão/presidente). */
export default function AtivarAvisos({ teste = false, compacto = false }: { teste?: boolean; compacto?: boolean }) {
  const [estado, setEstado] = useState<EstadoAvisos | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)

  useEffect(() => {
    estadoAvisos().then(setEstado).catch(() => setEstado('sem-suporte'))
  }, [])

  async function agir(fn: () => Promise<EstadoAvisos>) {
    setOcupado(true)
    setMsg(null)
    try {
      setEstado(await fn())
    } catch (e) {
      setMsg({ ok: false, t: erroMsg(e) })
    } finally {
      setOcupado(false)
    }
  }

  async function testar() {
    setOcupado(true)
    setMsg(null)
    const { error } = await createClient().rpc('push_teste')
    setOcupado(false)
    setMsg(error ? { ok: false, t: erroMsg(error) } : { ok: true, t: 'Aviso de teste enviado. Deve chegar em alguns segundos.' })
  }

  if (!estado) return null

  return (
    <div className="col gap-10">
      {(!compacto || estado !== 'desligado') && <span className="s13 mut">{TEXTO[estado]}</span>}
      {estado === 'desligado' && (
        <button className="btn yel full" disabled={ocupado} onClick={() => agir(ativarAvisos)}>
          {ocupado ? 'Ativando…' : 'Ativar avisos'}
        </button>
      )}
      {estado === 'ligado' && (
        <div className="row" style={{ gap: 8 }}>
          {teste && (
            <button className="btn sm flex-1" disabled={ocupado} onClick={testar}>
              Mandar aviso de teste
            </button>
          )}
          <button className="btn sm" style={{ background: 'transparent', color: 'var(--mut)', boxShadow: 'none', borderColor: 'transparent' }} disabled={ocupado} onClick={() => agir(desativarAvisos)}>
            Desligar
          </button>
        </div>
      )}
      {msg && (
        <span className={msg.ok ? 's13 yel' : 'erro'} role={msg.ok ? 'status' : 'alert'}>
          {msg.t}
        </span>
      )}
    </div>
  )
}
