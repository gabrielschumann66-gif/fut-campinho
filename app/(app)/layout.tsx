import { redirect } from 'next/navigation'
import BottomNav from '@/components/BottomNav'
import Confirmacao from '@/components/Confirmar'
import ExigirAvisos from '@/components/ExigirAvisos'
import { MedalhasProvider } from '@/components/MedalhaDoNome'
import RevelarMedalha from '@/components/RevelarMedalha'
import { getConfig, getContexto, getMedalhas } from '@/lib/dados'
import { isAdmin, nomeExibicao, precisaOnboarding, primeiroNome } from '@/lib/util'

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
      {minha && <RevelarMedalha jogadorId={perfil.id} nome={primeiroNome(nomeExibicao(perfil))} temporada={minha.temporada} lugar={minha.lugar} pts={minha.pts} />}
      <ExigirAvisos grupo={config.nome_grupo} />
      <Confirmacao />
    </div>
  )
}
