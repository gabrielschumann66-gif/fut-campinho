import { redirect } from 'next/navigation'
import BottomNav from '@/components/BottomNav'
import Confirmacao from '@/components/Confirmar'
import ExigirAvisos from '@/components/ExigirAvisos'
import { MedalhasProvider } from '@/components/MedalhaDoNome'
import RevelarMedalha from '@/components/RevelarMedalha'
import RewindTemporada from '@/components/RewindTemporada'
import { getConfig, getContexto, getMedalhas, temporadaAtual } from '@/lib/dados'
import { isAdmin, nomeExibicao, precisaOnboarding } from '@/lib/util'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [{ perfil }, config] = await Promise.all([getContexto(), getConfig()])
  // Primeiro acesso: o presidente configura o grupo; todo mundo passa pelo onboarding
  if (perfil.papel === 'presidente' && !config.configurado_em) redirect('/configurar')
  if (precisaOnboarding(perfil)) redirect('/bem-vindo')
  const medalhas = await getMedalhas()
  const minha = medalhas.find((m) => m.jogador_id === perfil.id)
  return (
    <div className="app">
      <MedalhasProvider medalhas={Object.fromEntries(medalhas.map((m) => [m.jogador_id, m.lugar]))}>{children}</MedalhasProvider>
      <BottomNav admin={isAdmin(perfil.papel)} />
      {/* Quando a temporada vira: Rewind para todo mundo que jogou e, em seguida, a medalha só para o top 3 */}
      {temporadaAtual() > 1 && (
        <RewindTemporada
          jogadorId={perfil.id}
          nome={nomeExibicao(perfil)}
          avatar={perfil.avatar}
          temporada={temporadaAtual() - 1}
          depois={
            minha && (
              <RevelarMedalha
                jogadorId={perfil.id}
                nome={nomeExibicao(perfil)}
                avatar={perfil.avatar}
                temporada={minha.temporada}
                lugar={minha.lugar}
                numeros={{ pts: minha.numeros.pts, v: minha.numeros.v, gols: minha.numeros.gols, assist: minha.numeros.assist }}
              />
            )
          }
        />
      )}
      <ExigirAvisos grupo={config.nome_grupo} />
      <Confirmacao />
    </div>
  )
}
