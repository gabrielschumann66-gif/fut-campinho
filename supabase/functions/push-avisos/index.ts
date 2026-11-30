// Fut Campinho — envia os avisos no celular (Web Push).
// Chamado pelo banco (pg_net) com o cabeçalho x-push-segredo. As chaves ficam em privado.push_config.
// tipo: 'inicio' (chegou a hora da rodada) · 'fim' (rodada finalizada) · 'teste' (só para quem pediu)
import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2'

type Aviso = { titulo: string; corpo: string; url: string }

const sortear = <T,>(lista: T[]) => lista[Math.floor(Math.random() * lista.length)]

function montar(tipo: string, n: number | null, local: string, grupo: string): Aviso {
  const R = n ? `Rodada ${n}` : 'A rodada'
  const r = R.toLowerCase()
  if (tipo === 'inicio') {
    const a = sortear([
      { titulo: '⚽ ROLA A BOLA, RAPAZIADA!', corpo: `${R} começando agora no ${local}. Alonga essa posterior que hoje tem!` },
      { titulo: '🚨 É HOJE, É AGORA!', corpo: `${R} no ar. Quem chegar atrasado começa no gol, regra da casa.` },
      { titulo: '📣 APITA O JUIZ!', corpo: `Chuteira amarrada, garrafinha cheia: a ${r} começou. Bora fazer história (ou passar vergonha).` },
      { titulo: '🔥 TÁ ON!', corpo: `O ${grupo} começou. Abre o app e acompanha o placar ao vivo, lance a lance.` },
    ])
    return { ...a, url: '/partida' }
  }
  if (tipo === 'fim') {
    const a = sortear([
      { titulo: '🏁 FIM DE PAPO!', corpo: `${R} encerrada. Deu craque ou deu bagre? Corre ver quem levou a carta!` },
      { titulo: '👑 TEMOS UM CRAQUE!', corpo: `${R} acabou e o Man of the Match já foi definido. Vem conferir no app.` },
      { titulo: '📊 ACABOOOU!', corpo: `Ranking atualizado, resenha liberada. Bora ver quem foi o craque da ${r}.` },
      { titulo: '🎙️ E O CRAQUE DA RODADA É…', corpo: `Suspense! Abre o app e descobre quem brilhou na ${r}.` },
    ])
    return { ...a, url: '/craque' }
  }
  return { titulo: '🧪 TESTE NO VAR', corpo: `Se você leu isso, os avisos do ${grupo} estão funcionando. Pode voltar pra resenha.`, url: '/' }
}

Deno.serve(async (req) => {
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  const { data: cfgs, error: erroCfg } = await supabase.rpc('push_config_servidor')
  const cfg = Array.isArray(cfgs) ? cfgs[0] : cfgs
  if (erroCfg || !cfg) return new Response('sem configuração', { status: 500 })
  if (req.headers.get('x-push-segredo') !== cfg.segredo) return new Response('não autorizado', { status: 401 })

  const { tipo, rodada_id, perfil_id } = (await req.json().catch(() => ({}))) as { tipo?: string; rodada_id?: number | null; perfil_id?: string | null }
  if (!tipo) return new Response('sem tipo', { status: 400 })

  webpush.setVapidDetails('https://futcampinho.com.br', cfg.vapid_publica, cfg.vapid_privada)

  const [{ data: config }, { data: rodada }] = await Promise.all([
    supabase.from('config').select('nome_grupo, local_padrao').eq('id', 1).maybeSingle(),
    rodada_id ? supabase.from('rodadas').select('numero, local').eq('id', rodada_id).maybeSingle() : Promise.resolve({ data: null }),
  ])
  const aviso = montar(tipo, rodada?.numero ?? null, rodada?.local ?? config?.local_padrao ?? 'quadra', config?.nome_grupo ?? 'Fut Campinho')

  let q = supabase.from('push_inscricoes').select('endpoint, p256dh, auth')
  if (perfil_id) q = q.eq('perfil_id', perfil_id)
  const { data: inscricoes } = await q

  const payload = JSON.stringify(aviso)
  let enviados = 0
  const mortos: string[] = []
  await Promise.all(
    (inscricoes ?? []).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 * 60 * 6, urgency: 'high' })
        enviados++
      } catch (e) {
        const st = (e as { statusCode?: number }).statusCode
        if (st === 404 || st === 410) mortos.push(s.endpoint)
        else console.error('falha ao enviar', st, (e as Error).message)
      }
    }),
  )
  if (mortos.length) await supabase.from('push_inscricoes').delete().in('endpoint', mortos)

  console.log(JSON.stringify({ tipo, rodada_id, enviados, removidos: mortos.length, total: inscricoes?.length ?? 0 }))
  return new Response(JSON.stringify({ enviados, removidos: mortos.length }), { headers: { 'Content-Type': 'application/json' } })
})
