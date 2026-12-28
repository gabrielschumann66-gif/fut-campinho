'use client'

import { useEffect, useState } from 'react'
import Avatar from '@/components/Avatar'
import { buscarRewind, type Rewind } from '@/lib/rewind'
import { ddmm, primeiroNome } from '@/lib/util'

const chaveDe = (jogadorId: string, temporada: number) => `rewind-visto:${jogadorId}:${temporada}`
const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios)

/**
 * Rewind da temporada: abre sozinho uma vez, para todo mundo que jogou, quando a temporada vira.
 * Em telas, como um story: toque na direita avança, na esquerda volta. `depois` só aparece quando ele fecha.
 */
export default function RewindTemporada({
  jogadorId,
  nome,
  avatar,
  temporada,
  depois,
}: {
  jogadorId: string
  nome: string
  avatar?: string | null
  temporada: number
  depois?: React.ReactNode
}) {
  const chave = chaveDe(jogadorId, temporada)
  const [estado, setEstado] = useState<'esperando' | 'aberto' | 'fim'>('esperando')
  const [dados, setDados] = useState<Rewind | null>(null)
  const [i, setI] = useState(0)

  useEffect(() => {
    let vivo = true
    ;(async () => {
      try {
        if (localStorage.getItem(chave)) return setEstado('fim')
        const r = await buscarRewind(jogadorId, temporada)
        if (!vivo) return
        setDados(r)
        setEstado(r ? 'aberto' : 'fim')
      } catch {
        if (vivo) setEstado('fim')
      }
    })()
    return () => {
      vivo = false
    }
  }, [chave, jogadorId, temporada])

  if (estado === 'fim') return depois ?? null
  if (estado === 'esperando' || !dados) return null

  const { numeros: n, rodadas, dupla } = dados
  const melhor = [...rodadas].sort((a, b) => b.pts - a.pts)[0]
  const teto = Math.max(1, melhor?.pts ?? 1)
  const defesas = (n.defesas ?? 0) + (n.defesas_gol ?? 0)
  const foto = (
    <span className="rv-foto rw-aro">
      <Avatar id={avatar} nome={nome} size={190} />
    </span>
  )

  const telas = [
    <div key="abre" className="rw-tela">
      {foto}
      <b className="rw-titulo">{primeiroNome(nome)}, essa foi a sua temporada</b>
      <p className="rw-texto">
        {rodadas.length} {plural(rodadas.length, 'rodada', 'rodadas')} e {n.jogos} {plural(n.jogos, 'jogo', 'jogos')} em 2 meses
      </p>
    </div>,
    <div key="numeros" className="rw-tela rw-esq">
      <b className="rw-titulo">O que você fez em campo</b>
      <ul className="rw-lista">
        {(
          [
            [n.gols, plural(n.gols, 'gol', 'gols')],
            [n.assist, plural(n.assist, 'assistência', 'assistências')],
            [n.v, plural(n.v, 'vitória', 'vitórias')],
            [defesas, plural(defesas, 'defesa', 'defesas')],
          ] as const
        )
          .filter(([v]) => v > 0)
          .map(([v, rotulo]) => (
            <li key={rotulo}>
              <b>{v}</b>
              <span>{rotulo}</span>
            </li>
          ))}
      </ul>
    </div>,
    melhor && melhor.pts > 0 && (
      <div key="melhor" className="rw-tela rw-esq">
        <b className="rw-titulo">Seu melhor dia foi {ddmm(melhor.data)}</b>
        <div className="rw-destaque">
          <b>{melhor.pts}</b>
          <span>pontos na rodada {melhor.numero}</span>
        </div>
        <div className="rw-barras" role="img" aria-label={rodadas.map((r) => `Rodada ${r.numero}: ${r.pts} pontos`).join(', ')}>
          {rodadas.map((r) => (
            <span key={r.rodada_id} className={r.rodada_id === melhor.rodada_id ? 'on' : ''}>
              <i>{r.pts}</i>
              <em style={{ height: `${Math.max(4, (Math.max(0, r.pts) / teto) * 100)}%` }} />
              <small>R{r.numero}</small>
            </span>
          ))}
        </div>
      </div>
    ),
    dupla && (
      <div key="dupla" className="rw-tela">
        <div className="rw-dupla">
          <Avatar id={avatar} nome={nome} size={136} borda="#0b0b0a" />
          <Avatar id={dupla.avatar} nome={dupla.nome} size={136} borda="#0b0b0a" />
        </div>
        <b className="rw-titulo">Você e {primeiroNome(dupla.nome)} jogam de olho fechado</b>
        <div className="rw-destaque centro">
          <b>{dupla.juntos}</b>
          <span>{plural(dupla.juntos, 'gol junto', 'gols juntos')}</span>
        </div>
        <p className="rw-texto">
          {[
            dupla.recebeu > 0 && `${primeiroNome(dupla.nome)} te deu ${dupla.recebeu} ${plural(dupla.recebeu, 'passe', 'passes')}`,
            dupla.deu > 0 && `você deu ${dupla.deu}`,
          ]
            .filter(Boolean)
            .join(' e ')}
        </p>
      </div>
    ),
    <div key="resumo" className="rw-tela">
      {foto}
      <b className="rw-titulo" style={{ marginTop: 22 }}>{nome}</b>
      {/* Quem ganhou medalha descobre a posição só na revelação, que vem logo depois */}
      <p className="rw-texto">{depois ? 'Sua temporada em números' : `${dados.posicao}º entre ${dados.jogadores} jogadores`}</p>
      <div className="rv-placar">
        <div className="rv-pts">
          <b>{n.pts}</b>
          <span>pontos</span>
        </div>
        <dl>
          <div><dd>{n.v}</dd><dt>Vitórias</dt></div>
          <div><dd>{n.gols}</dd><dt>Gols</dt></div>
          <div><dd>{n.assist}</dd><dt>Assist.</dt></div>
        </dl>
      </div>
    </div>,
  ].filter(Boolean)

  const ultima = i === telas.length - 1
  function fechar() {
    localStorage.setItem(chave, '1')
    setEstado('fim')
  }

  return (
    <div className="med-tela rw" role="dialog" aria-modal="true" aria-label={`Rewind da temporada ${temporada}`}>
      <span className="rv-raios" aria-hidden="true" />
      <div className="rw-barra" aria-hidden="true">
        {telas.map((_, k) => <span key={k} className={k <= i ? 'on' : ''} />)}
      </div>
      <div className="rw-cabeca">
        <span>Rewind da temporada {temporada}</span>
        <button type="button" onClick={fechar}>Pular</button>
      </div>
      <div key={i} className="rw-palco" aria-live="polite">{telas[i]}</div>
      {i > 0 && <button type="button" className="rw-volta" aria-label="Voltar" onClick={() => setI(i - 1)} />}
      {!ultima && <button type="button" className="rw-vai" aria-label="Avançar" onClick={() => setI(i + 1)} />}
      <button type="button" className="btn yel full rw-btn" onClick={() => (ultima ? fechar() : setI(i + 1))}>
        {!ultima ? 'Continuar' : depois ? 'Tem uma surpresa para você' : `Bora para a temporada ${temporada + 1}`}
      </button>
    </div>
  )
}
