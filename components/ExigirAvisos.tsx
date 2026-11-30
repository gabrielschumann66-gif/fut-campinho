'use client'

import { useEffect, useState } from 'react'
import { ativarAvisos, estadoAvisos, type EstadoAvisos } from '@/lib/push'
import { erroMsg } from '@/lib/util'

const CHAVE = 'fut-avisos-seguiu-sem'

/**
 * Trava o app até o jogador ativar os avisos.
 * Se o celular já bloqueou (o app não pode perguntar de novo), ensina a liberar e deixa seguir.
 * Navegador sem suporte (computador, Safari fora do app instalado): não trava.
 */
export default function ExigirAvisos() {
  const [estado, setEstado] = useState<EstadoAvisos | null>(null)
  const [seguiu, setSeguiu] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    try {
      setSeguiu(sessionStorage.getItem(CHAVE) === '1')
    } catch {}
    estadoAvisos()
      .then(setEstado)
      .catch(() => setEstado('sem-suporte'))
  }, [])

  if (!estado || estado === 'ligado' || estado === 'sem-suporte' || estado === 'precisa-instalar') return null
  if (estado === 'bloqueado' && seguiu) return null

  async function ativar() {
    setOcupado(true)
    setErro(null)
    try {
      setEstado(await ativarAvisos())
    } catch (e) {
      setErro(erroMsg(e))
    } finally {
      setOcupado(false)
    }
  }

  function seguirSem() {
    try {
      sessionStorage.setItem(CHAVE, '1')
    } catch {}
    setSeguiu(true)
  }

  return (
    <div className="trava-avisos" role="dialog" aria-modal="true" aria-label="Ativar avisos">
      <div className="onb" style={{ minHeight: '100dvh' }}>
        <div className="onb-conteudo" style={{ justifyContent: 'center' }}>
          <div className="onb-ilus col gap-8">
            {[
              ['⚽ ROLA A BOLA, RAPAZIADA!', 'A rodada começou. Pega o colete e vem que hoje tem!'],
              ['🏁 FIM DE PAPO!', 'Rodada encerrada. Deu craque ou deu bagre? Corre ver!'],
            ].map(([t, c]) => (
              <div key={t} className="item" style={{ alignItems: 'flex-start' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/icons/icon-192.png" alt="" width={36} height={36} style={{ borderRadius: 9 }} />
                <span className="col" style={{ gap: 2, minWidth: 0 }}>
                  <span className="bold" style={{ fontSize: 14 }}>{t}</span>
                  <span className="small mut">{c}</span>
                </span>
              </div>
            ))}
          </div>
          <div className="col gap-8">
            <span className="kicker">Antes de entrar</span>
            <h1 className="title onb-titulo">{estado === 'bloqueado' ? 'LIBERE OS AVISOS' : 'ATIVE OS AVISOS'}</h1>
            <p className="onb-corpo">
              {estado === 'bloqueado' ? (
                <>
                  Os avisos estão bloqueados neste celular. Abra as <b>Configurações</b>, procure o <b>Fut Campinho</b> (ou o navegador) em{' '}
                  <b>Notificações</b> e permita. Depois é só abrir o app de novo.
                </>
              ) : (
                <>
                  É por aqui que você fica sabendo quando a rodada começa e quem foi o craque. Toque no botão e depois em <b>Permitir</b>.
                </>
              )}
            </p>
          </div>
        </div>
        {erro && <span className="erro" role="alert">{erro}</span>}
        <div className="onb-acoes" style={{ flexDirection: 'column' }}>
          {estado === 'desligado' ? (
            <button className="btn yel full" disabled={ocupado} onClick={ativar}>
              {ocupado ? 'Ativando…' : 'Ativar avisos'}
            </button>
          ) : (
            <button className="btn sm" style={{ alignSelf: 'center', background: 'transparent', color: 'var(--mut)', boxShadow: 'none', borderColor: 'transparent' }} onClick={seguirSem}>
              Continuar sem avisos
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
