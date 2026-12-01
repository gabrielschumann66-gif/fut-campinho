// Arte do craque para o story (PNG 1080×1920), gerada no servidor: sai igual em qualquer celular.
import { carregarCraque } from '@/lib/craque'
import { getConfig, getContexto } from '@/lib/dados'
import { logoDe } from '@/lib/config'
import { desenharArte } from '@/lib/arte-story'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const url = new URL(req.url)
  const rodada = url.searchParams.get('rodada')
  const [{ supabase }, config] = await Promise.all([getContexto(), getConfig()])
  const dados = await carregarCraque(supabase, rodada ? Number(rodada) : undefined)
  if (!dados) return new Response('sem craque', { status: 404 })
  return desenharArte(dados, config, logoDe(config), url.origin)
}
