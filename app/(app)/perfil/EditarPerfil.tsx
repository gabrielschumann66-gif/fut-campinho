'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import Avatar from '@/components/Avatar'
import EscolherAvatar from '@/components/EscolherAvatar'
import { IconEngrenagem } from '@/components/icons'
import { createClient } from '@/lib/supabase/client'
import { erroMsg, type Perfil } from '@/lib/util'

const POSICOES = ['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'ATA']
const EVENTO = 'fut-editar-perfil'

/** Botão grande na tela do perfil que abre a mesma edição da engrenagem. */
export function BotaoEditarPerfil({ perfil }: { perfil: Perfil }) {
  return (
    <button className="card row editar-perfil-cta" onClick={() => window.dispatchEvent(new Event(EVENTO))}>
      <Avatar id={perfil.avatar} nome={perfil.nome} size={44} borda="var(--yel)" />
      <span className="col flex-1" style={{ gap: 2, minWidth: 0, textAlign: 'left' }}>
        <span className="bold" style={{ fontSize: 15 }}>Editar meu perfil</span>
        <span className="small mut">Foto, apelido, posição e PIN</span>
      </span>
      <span className="editar-perfil-seta" aria-hidden="true">
        <IconEngrenagem />
      </span>
    </button>
  )
}

export default function EditarPerfil({ perfil, abrirSenha }: { perfil: Perfil; abrirSenha: boolean }) {
  const router = useRouter()
  const [aberto, setAberto] = useState(abrirSenha)
  const [nome, setNome] = useState(perfil.nome)
  const [apelido, setApelido] = useState(perfil.apelido ?? '')
  const [posicao, setPosicao] = useState(perfil.posicao)
  const [avatar, setAvatar] = useState<string | null>(perfil.avatar ?? null)
  const [senha, setSenha] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    const abrir = () => {
      setMsg(null)
      setAberto(true)
    }
    window.addEventListener(EVENTO, abrir)
    return () => window.removeEventListener(EVENTO, abrir)
  }, [])

  async function salvar(e: React.FormEvent) {
    e.preventDefault()
    setSalvando(true)
    setMsg(null)
    const supabase = createClient()
    const { error } = await supabase
      .from('profiles')
      .update({ nome: nome.trim(), apelido: apelido.trim() || null, posicao, avatar })
      .eq('id', perfil.id)
    if (!error && senha) {
      const r = await supabase.auth.updateUser({ password: senha })
      if (r.error) {
        setSalvando(false)
        return setMsg({ ok: false, t: erroMsg(r.error) })
      }
    }
    setSalvando(false)
    if (error) return setMsg({ ok: false, t: erroMsg(error) })
    setSenha('')
    setMsg({ ok: true, t: 'Perfil salvo.' })
    router.refresh()
  }

  async function sair() {
    await createClient().auth.signOut()
    router.replace('/login')
    router.refresh()
  }

  return (
    <>
      <button className="btn sm editar-perfil-btn" aria-label="Editar perfil" aria-expanded={aberto} onClick={() => setAberto((a) => !a)}>
        <IconEngrenagem size={18} />
        Editar
      </button>
      {aberto && (
        <div className="sheet-bg" role="dialog" aria-label="Editar perfil" onClick={(e) => e.target === e.currentTarget && setAberto(false)}>
          <form onSubmit={salvar} className="card sheet col gap-16">
            <div className="between">
              <h2 className="h2">EDITAR PERFIL</h2>
              <button type="button" className="btn sm" onClick={() => setAberto(false)}>
                Fechar
              </button>
            </div>

            <EscolherAvatar perfilId={perfil.id} nome={apelido.trim() || nome} valor={avatar} onChange={setAvatar} />

            <div className="grid-2" style={{ gap: 10 }}>
              <label className="field">
                Nome
                <input className="input" value={nome} onChange={(e) => setNome(e.target.value)} required />
              </label>
              <label className="field">
                Apelido
                <input className="input" value={apelido} placeholder="Aparece no ranking" onChange={(e) => setApelido(e.target.value)} />
              </label>
            </div>
            <div className="field">
              Posição
              <div className="chips">
                {POSICOES.map((p) => (
                  <button type="button" key={p} className={`chip${posicao === p ? ' on' : ''}`} onClick={() => setPosicao(p)} aria-pressed={posicao === p}>
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <label className="field">
              Trocar PIN (opcional, 6 números)
              <input
                className="input pin"
                type="password"
                inputMode="numeric"
                minLength={6}
                maxLength={6}
                value={senha}
                onChange={(e) => setSenha(e.target.value.replace(/\D/g, '').slice(0, 6))}
                autoComplete="new-password"
              />
            </label>
            {msg && <span className={msg.ok ? 'ok' : 'erro'}>{msg.t}</span>}
            <button className="btn yel full" style={{ height: 52 }} disabled={salvando}>
              {salvando ? 'Salvando…' : 'Salvar perfil'}
            </button>
            <button type="button" className="btn full" style={{ background: 'transparent', color: 'var(--mut)' }} onClick={sair}>
              Sair da conta
            </button>
          </form>
        </div>
      )}
    </>
  )
}
