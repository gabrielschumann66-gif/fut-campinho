// Fut Campinho — envia os avisos no celular (Web Push).
// Chamado pelo banco (pg_net) com o cabeçalho x-push-segredo. As chaves ficam em privado.push_config.
// tipo: 'hoje' (12h30 do dia do jogo) · 'inicio' (chegou a hora da rodada) · 'fim' (rodada finalizada, só com craque definido)
//       · 'confirmar' (lembrete individual) · 'teste' (só para quem pediu)
import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2'

type Aviso = { titulo: string; corpo: string; url: string }

const sortear = <T,>(lista: T[]) => lista[Math.floor(Math.random() * lista.length)]

type Lider = { nome: string; pts: number } | null

function montar(tipo: string, n: number | null, local: string, grupo: string, lider: Lider): Aviso {
  const R = n ? `Rodada ${n}` : 'rodada'
  if (tipo === 'hoje') {
    const corpos = [
      `${n ? R : 'Rodada'} hoje às 19h. Confirme presença e corre ver o ranking: quem sobe hoje?`,
      `${n ? R : 'Rodada'} às 19h. Cada gol vale +8 no ranking. Bora buscar seus pontos?`,
    ]
    if (lider) corpos.push(`${n ? R : 'Rodada'} às 19h. ${lider.nome} lidera o ranking com ${lider.pts} pts. Quem vai tirar do topo?`)
    return { titulo: '⚽ HOJE TEM, RAPAZIADA!', corpo: sortear(corpos), url: '/ranking' }
  }
  if (tipo === 'inicio') {
    const a = sortear([
      { titulo: '⚽ ROLA A BOLA, RAPAZIADA!', corpo: `A ${R} começou na ${local}. Pega o colete e vem que hoje tem!` },
      { titulo: '🚨 É HOJE, É AGORA!', corpo: `${n ? R : 'Rodada'} no ar. Bora pra quadra que a resenha já começou!` },
      { titulo: '👟 AMARRA A CHUTEIRA!', corpo: `Começou a ${R}. Hoje tem gol, tem resenha e tem carta de craque em jogo.` },
      { titulo: '🔥 TÁ ON!', corpo: 'Bola no chão e coletes separados. Abre o app e acompanha o placar lance a lance.' },
    ])
    return { ...a, url: '/partida' }
  }
  if (tipo === 'fim') {
    const a = sortear([
      { titulo: '🏁 FIM DE PAPO!', corpo: `${n ? R : 'Rodada'} encerrada. Deu craque ou deu bagre? Corre ver quem levou a carta!` },
      { titulo: '👑 TEMOS UM CRAQUE!', corpo: `Acabou a ${R} e o craque da rodada já foi definido. Vem conferir no app.` },
      { titulo: '📊 ACABOOOU!', corpo: 'Ranking atualizado e resenha liberada. Bora ver quem foi o craque da rodada.' },
      { titulo: '🎙️ E O CRAQUE DA RODADA É…', corpo: `Suspense! Abre o app e descobre quem amassou na ${R}.` },
    ])
    return { ...a, url: '/craque' }
  }
  if (tipo === 'confirmar') {
    return { titulo: `⏰ ${R.toUpperCase()} É HOJE, 19H!`, corpo: 'Confirme sua presença no app ou no Grupo. Bora fechar os times! ⚽', url: '/' }
  }
  return { titulo: '📡 TESTANDO, TESTANDO!', corpo: `Se você leu isso, os avisos do ${grupo} estão funcionando. Pode voltar pra resenha.`, url: '/' }
}

Deno.serve(async (req) => {
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  const { data: cfgs, error: erroCfg } = await supabase.rpc('push_config_servidor')
  const cfg = Array.isArray(cfgs) ? cfgs[0] : cfgs
  if (erroCfg || !cfg) return new Response('sem configuração', { status: 500 })
  if (req.headers.get('x-push-segredo') !== cfg.segredo) return new Response('não autorizado', { status: 401 })

  const { tipo, rodada_id, perfil_id } = (await req.json().catch(() => ({}))) as { tipo?: string; rodada_id?: number | null; perfil_id?: string | null }
  if (!tipo) return new Response('sem tipo', { status: 400 })
  // O lembrete é sempre individual: nunca vai para todo mundo de uma vez
  if (tipo === 'confirmar' && !perfil_id) return new Response('lembrete sem jogador', { status: 400 })

  webpush.setVapidDetails('https://futcampinho.com.br', cfg.vapid_publica, cfg.vapid_privada)

  const [{ data: config }, { data: rodada }] = await Promise.all([
    supabase.from('config').select('nome_grupo, local_padrao').eq('id', 1).maybeSingle(),
    rodada_id ? supabase.from('rodadas').select('numero, local, temporada, status').eq('id', rodada_id).maybeSingle() : Promise.resolve({ data: null }),
  ])

  // Rodada que não aconteceu não gera aviso; o de fim só sai com craque definido
  if (rodada?.status === 'sem_jogo') return new Response('rodada sem jogo', { status: 200 })
  if (tipo === 'fim') {
    const { data: craque } = await supabase.from('v_craque_rodada').select('jogador_id').eq('rodada_id', rodada_id).maybeSingle()
    if (!craque) return new Response('rodada sem craque', { status: 200 })
  }
  let lider: Lider = null
  if (tipo === 'hoje' && rodada?.temporada) {
    const { data: topo } = await supabase
      .from('v_ranking_temporada').select('nome, pts').eq('temporada', rodada.temporada)
      .order('pts', { ascending: false }).limit(1).maybeSingle()
    if (topo && topo.pts > 0) lider = { nome: topo.nome, pts: topo.pts }
  }
  const aviso = montar(tipo, rodada?.numero ?? null, rodada?.local ?? config?.local_padrao ?? 'quadra', config?.nome_grupo ?? 'Fut Campinho', lider)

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
