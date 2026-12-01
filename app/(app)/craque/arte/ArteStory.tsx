'use client'

import { useState } from 'react'
import { IconUpload } from '@/components/icons'

/**
 * A arte é gerada no servidor (craque/arte/imagem), então a prévia é exatamente o PNG que vai para o story,
 * com as mesmas fontes em qualquer celular.
 */
export default function ArteStory({ rodadaId, rodada }: { rodadaId: number; rodada: number }) {
  const src = `/craque/arte/imagem?rodada=${rodadaId}`
  const [carregou, setCarregou] = useState(false)
  const [gerando, setGerando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function compartilhar() {
    setGerando(true)
    setErro(null)
    try {
      const r = await fetch(src, { cache: 'no-store' })
      if (!r.ok) throw new Error()
      const blob = await r.blob()
      const arquivo = new File([blob], `craque-rodada-${rodada}.png`, { type: 'image/png' })
      if (navigator.canShare?.({ files: [arquivo] })) {
        await navigator.share({ files: [arquivo], title: `Craque da rodada ${rodada}` })
      } else {
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = arquivo.name
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 5000)
      }
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setErro('Não foi possível gerar a imagem. Tente de novo.')
    } finally {
      setGerando(false)
    }
  }

  return (
    <div className="col gap-12">
      <div style={{ position: 'relative', width: '100%', aspectRatio: '9 / 16', borderRadius: 18, overflow: 'hidden', background: '#070706' }}>
        {!carregou && (
          <span className="small mut" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            Montando a arte…
          </span>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={`Arte do craque da rodada ${rodada}`}
          onLoad={() => setCarregou(true)}
          onError={() => setErro('Não foi possível montar a arte. Tente de novo.')}
          style={{ width: '100%', height: '100%', display: 'block', opacity: carregou ? 1 : 0, transition: 'opacity .2s' }}
        />
      </div>

      <button className="btn yel seta full" onClick={compartilhar} disabled={gerando || !carregou}>
        {gerando ? 'Gerando imagem…' : 'Baixar / compartilhar'}
        <span className="bola" aria-hidden="true">
          <IconUpload size={18} />
        </span>
      </button>
      {erro && <span className="erro">{erro}</span>}
    </div>
  )
}
