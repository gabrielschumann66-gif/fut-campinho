'use client'

import { useEffect, useState } from 'react'
import { ativarAvisos, estadoAvisos } from '@/lib/push'
import { erroMsg } from '@/lib/util'

const CHAVE = 'fut-avisos-dispensado'

/** Convite na tela inicial para ligar os avisos (só aparece quando dá para ligar e ainda não ligou). */
export default function BannerAvisos() {
  const [mostrar, setMostrar] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let dispensado = false
    try {
      dispensado = localStorage.getItem(CHAVE) === '1'
    } catch {}
    if (dispensado) return
    estadoAvisos()
      .then((e) => setMostrar(e === 'desligado'))
      .catch(() => {})
  }, [])

  if (!mostrar) return null

  async function ativar() {
    setOcupado(true)
    setErro(null)
    try {
      const e = await ativarAvisos()
      if (e !== 'desligado') setMostrar(false)
    } catch (x) {
      setErro(erroMsg(x))
    } finally {
      setOcupado(false)
    }
  }

  function dispensar() {
    try {
      localStorage.setItem(CHAVE, '1')
    } catch {}
    setMostrar(false)
  }

  return (
    <section className="card tight col gap-10" style={{ borderColor: 'var(--yel-line)' }}>
      <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
        <span style={{ fontSize: 26, lineHeight: 1 }} aria-hidden="true">📣</span>
        <div className="col flex-1" style={{ gap: 2 }}>
          <span className="bold">Não perca o apito inicial</span>
          <span className="s13 mut">Aviso quando a rodada começar e quando sair o craque.</span>
        </div>
      </div>
      <div className="row" style={{ gap: 8 }}>
        <button className="btn yel sm flex-1" disabled={ocupado} onClick={ativar}>
          {ocupado ? 'Ativando…' : 'Ativar avisos'}
        </button>
        <button className="btn sm" style={{ background: 'transparent', color: 'var(--mut)', boxShadow: 'none', borderColor: 'transparent' }} onClick={dispensar}>
          Agora não
        </button>
      </div>
      {erro && <span className="erro" role="alert">{erro}</span>}
    </section>
  )
}
