'use client'

import { createClient } from '@/lib/supabase/client'

/** Chave pública VAPID (a privada fica só no banco, em privado.push_config). */
export const VAPID_PUBLICA = 'BOCC540adbLkbTOvBa6CVD3637Cu7FISHHtqqd01kexWCc9WudnrHfX6TcbypBGGfn9xu3TwucvSqXV8vabXU-0'

export type EstadoAvisos = 'sem-suporte' | 'precisa-instalar' | 'bloqueado' | 'desligado' | 'ligado'

const base64ParaBytes = (b64: string) => {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const bin = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

const ehIphone = () => /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const instalado = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

export async function estadoAvisos(): Promise<EstadoAvisos> {
  if (typeof window === 'undefined') return 'sem-suporte'
  const suporta = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
  if (!suporta) return ehIphone() && !instalado() ? 'precisa-instalar' : 'sem-suporte'
  if (Notification.permission === 'denied') return 'bloqueado'
  if (Notification.permission !== 'granted') return 'desligado'
  // getRegistration não fica esperando para sempre se o service worker ainda não foi registrado
  const reg = await navigator.serviceWorker.getRegistration('/')
  const sub = reg ? await reg.pushManager.getSubscription() : null
  return sub ? 'ligado' : 'desligado'
}

async function salvar(sub: PushSubscription) {
  const j = sub.toJSON() as { endpoint: string; keys?: { p256dh?: string; auth?: string } }
  if (!j.keys?.p256dh || !j.keys?.auth) throw new Error('O celular não devolveu as chaves do aviso.')
  const { error } = await createClient().rpc('salvar_inscricao', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth })
  if (error) throw error
}

/** Pede permissão (precisa vir de um toque) e inscreve este celular. */
export async function ativarAvisos(): Promise<EstadoAvisos> {
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') return perm === 'denied' ? 'bloqueado' : 'desligado'
  const reg = await navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready)
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ParaBytes(VAPID_PUBLICA) }))
  await salvar(sub)
  return 'ligado'
}

export async function desativarAvisos(): Promise<EstadoAvisos> {
  const reg = await navigator.serviceWorker.ready
  const sub = await reg.pushManager.getSubscription()
  if (sub) {
    await createClient().rpc('remover_inscricao', { p_endpoint: sub.endpoint })
    await sub.unsubscribe()
  }
  return 'desligado'
}

/** Ao abrir o app: se já tem permissão, garante que o celular está salvo para o login atual. */
export async function sincronizarAvisos() {
  try {
    if (!('PushManager' in window) || Notification.permission !== 'granted') return
    const reg = await navigator.serviceWorker.ready
    const sub = await reg.pushManager.getSubscription()
    if (sub) await salvar(sub)
  } catch {
    // sem login ou sem rede: tenta de novo na próxima abertura
  }
}
