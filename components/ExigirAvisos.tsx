'use client'

import { useCallback, useEffect, useState } from 'react'
import ExigirApp from '@/components/ExigirApp'
import { ativarAvisos, estadoAvisos, type EstadoAvisos } from '@/lib/push'
import { erroMsg } from '@/lib/util'

const ehIphone = () => /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const ehCelular = () => ehIphone() || /Android/i.test(navigator.userAgent)

/**
 * Obrigatório para todo mundo: o app só libera com os avisos LIGADOS neste aparelho.
 * - desligado: botão Ativar
 * - bloqueado: ensina a liberar nas configurações e confere de novo ao voltar
 * - iPhone fora do app instalado / navegador de dentro de outro app: ensina a instalar
 * - navegador sem suporte: pede para abrir no Chrome ou no app instalado
 */
export default function ExigirAvisos({ grupo }: { grupo: string }) {
  const [estado, setEstado] = useState<EstadoAvisos | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [conferiu, setConferiu] = useState(false)

  const conferir = useCallback(async () => {
    try {
      setEstado(await estadoAvisos())
    } catch {
      setEstado('sem-suporte')
    }
  }, [])

  useEffect(() => {
    conferir()
    // Voltou das configurações do celular: confere de novo sozinho
    const voltar = () => document.visibilityState === 'visible' && conferir()
    document.addEventListener('visibilitychange', voltar)
    window.addEventListener('focus', voltar)
    return () => {
      document.removeEventListener('visibilitychange', voltar)
      window.removeEventListener('focus', voltar)
    }
  }, [conferir])

  if (!estado || estado === 'ligado') return null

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

  async function conferirDeNovo() {
    setOcupado(true)
    await conferir()
    setOcupado(false)
    setConferiu(true)
  }

  // Precisa do app instalado (iPhone) ou está num navegador de dentro de outro app: mesma tela de instalar
  if (estado === 'precisa-instalar' || (estado === 'sem-suporte' && ehCelular())) {
    return (
      <div className="trava-avisos" role="dialog" aria-modal="true" aria-label="Instale o app para receber os avisos">
        <ExigirApp grupo={grupo} forcar>
          {/* App instalado mas o celular não tem avisos (iOS antigo) */}
          <TelaAvisos
            titulo="ATUALIZE O CELULAR"
            corpo={
              <>
                Este celular não recebe avisos de app. No iPhone, os avisos precisam do <b>iOS 16.4 ou mais novo</b>: vá em Ajustes &gt; Geral &gt;
                Atualização de Software. No Android, abra pelo <b>Chrome</b>.
              </>
            }
          />
        </ExigirApp>
      </div>
    )
  }

  return (
    <div className="trava-avisos" role="dialog" aria-modal="true" aria-label="Ativar avisos">
      {estado === 'desligado' && (
        <TelaAvisos
          titulo="ATIVE OS AVISOS"
          corpo={<>É por aqui que você fica sabendo quando a rodada começa e quem foi o craque. Toque no botão e depois em <b>Permitir</b>.</>}
          erro={erro}
          acao={
            <button className="btn yel full" style={{ height: 56, fontSize: 17 }} disabled={ocupado} onClick={ativar}>
              {ocupado ? 'Ativando…' : 'Ativar avisos'}
            </button>
          }
        />
      )}

      {estado === 'bloqueado' && (
        <TelaAvisos
          titulo="LIBERE OS AVISOS"
          corpo={
            ehIphone() ? (
              <>
                Os avisos estão bloqueados. Abra <b>Ajustes</b> &gt; <b>Notificações</b> &gt; <b>{grupo}</b> e ligue <b>Permitir Notificações</b>.
                Depois volte para cá.
              </>
            ) : /Android/i.test(navigator.userAgent) ? (
              <>
                Os avisos estão bloqueados. Segure o ícone do <b>{grupo}</b> &gt; <b>Informações do app</b> &gt; <b>Notificações</b> e ative. Se abriu
                pelo Chrome, toque no <b>cadeado</b> ao lado do endereço &gt; <b>Permissões</b> &gt; <b>Notificações</b> &gt; Permitir. Depois volte
                para cá.
              </>
            ) : (
              <>
                Os avisos estão bloqueados neste navegador. Clique no <b>cadeado</b> ao lado do endereço, em <b>Notificações</b> escolha{' '}
                <b>Permitir</b> e recarregue a página.
              </>
            )
          }
          erro={conferiu ? 'Ainda estão bloqueados. Libere nas configurações e toque de novo.' : null}
          acao={
            <button className="btn yel full" style={{ height: 56, fontSize: 17 }} disabled={ocupado} onClick={conferirDeNovo}>
              {ocupado ? 'Conferindo…' : 'Já liberei, conferir'}
            </button>
          }
        />
      )}

      {estado === 'sem-suporte' && (
        <TelaAvisos
          titulo="ABRA NO CHROME"
          corpo={
            <>
              Este navegador não recebe avisos. Abra <b>futcampinho.com.br</b> no <b>Chrome</b>, <b>Edge</b> ou <b>Firefox</b> (ou pelo app instalado
              no celular) e ative por lá.
            </>
          }
        />
      )}
    </div>
  )
}

function TelaAvisos({ titulo, corpo, acao, erro }: { titulo: string; corpo: React.ReactNode; acao?: React.ReactNode; erro?: string | null }) {
  return (
    <div className="onb" style={{ minHeight: 'calc(100dvh - env(safe-area-inset-top, 0px))' }}>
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
          <span className="kicker">Obrigatório para entrar</span>
          <h1 className="title onb-titulo">{titulo}</h1>
          <p className="onb-corpo">{corpo}</p>
        </div>
      </div>
      {erro && (
        <span className="erro" role="alert">
          {erro}
        </span>
      )}
      {acao && <div className="onb-acoes" style={{ flexDirection: 'column' }}>{acao}</div>}
    </div>
  )
}
