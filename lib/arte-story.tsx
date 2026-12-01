// Desenho da arte do craque para o story (PNG 1080×1920), gerada no servidor.
// Antes a imagem era montada no próprio celular, e cada navegador (principalmente o Safari) cortava ou trocava as fontes.
import { ImageResponse } from 'next/og'
import sharp from 'sharp'
import type { carregarCraque } from '@/lib/craque'
import { DENTRO, FORMA, METAL } from '@/lib/carta'
import { ddmm, iniciais } from '@/lib/util'
import { ehFoto, temaDe } from '@/components/Avatar'


const S = 2 // a arte é desenhada em 540×960 e sai em dobro
const W = 540
const H = 960
const n = (v: number) => v * S

const FONTE = 'https://fonts.gstatic.com/s/barlowcondensed/v13/HTxwL3I-JCGChYJ8VI-L6OO_au7B'
const PESOS = { 600: '4873_3E', 700: '46r2_3E', 800: '47b1_3E', 900: '45L0_3E' } as const
let fontes: Promise<{ name: string; data: ArrayBuffer; weight: 600 | 700 | 800 | 900; style: 'normal' }[]> | null = null
function carregarFontes() {
  fontes ??= Promise.all(
    Object.entries(PESOS).map(async ([peso, arq]) => {
      const r = await fetch(`${FONTE}${arq}.ttf`)
      if (!r.ok) throw new Error('fonte')
      return { name: 'Cond', data: await r.arrayBuffer(), weight: Number(peso) as 600 | 700 | 800 | 900, style: 'normal' as const }
    }),
  ).catch((e) => {
    fontes = null
    throw e
  })
  return fontes
}

/** Qualquer imagem (webp, svg, jpg…) vira PNG em data URL, que é o que o gerador entende. */
async function imagem(src: string | null | undefined, base: string, lado: number) {
  if (!src) return null
  try {
    const r = await fetch(new URL(src, base))
    if (!r.ok) return null
    const png = await sharp(Buffer.from(await r.arrayBuffer()), { density: 300 })
      .resize(lado, lado, { fit: 'cover' })
      .png()
      .toBuffer()
    return `data:image/png;base64,${png.toString('base64')}`
  } catch {
    return null
  }
}
async function logoPng(src: string, base: string, lado: number) {
  try {
    const r = await fetch(new URL(src, base))
    if (!r.ok) return null
    const png = await sharp(Buffer.from(await r.arrayBuffer()), { density: 300 })
      .resize(lado, lado, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer()
    return `data:image/png;base64,${png.toString('base64')}`
  } catch {
    return null
  }
}

const svg = (s: string) => `data:image/svg+xml;base64,${Buffer.from(s).toString('base64')}`

const coroa = (cor: string) =>
  svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${cor}"><path d="M3 7.5 7.5 11 12 4l4.5 7L21 7.5 19.2 18H4.8Z"/><rect x="4.8" y="19.2" width="14.4" height="2.4" rx="1"/></svg>`)
const estrela = (cor: string) =>
  svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${cor}"><path d="m12 2 2.9 6.6 7.1.7-5.4 4.8 1.6 7L12 17.3 5.8 21l1.6-7L2 9.3l7.1-.7Z"/></svg>`)
const barras = (cor: string) =>
  svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${cor}"><rect x="3" y="12" width="4.5" height="9" rx="1.2"/><rect x="9.75" y="7" width="4.5" height="14" rx="1.2"/><rect x="16.5" y="3" width="4.5" height="18" rx="1.2"/></svg>`)

/** Fundo: raios, brilho e a quadra vista de cima fazendo a moldura. */
function fundo() {
  const L = '#46433b'
  const raios = Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI) / 8
    const b = a + 0.08
    return `<path d="M270 430 L${(270 + 900 * Math.cos(a)).toFixed(1)} ${(430 + 900 * Math.sin(a)).toFixed(1)} L${(270 + 900 * Math.cos(b)).toFixed(1)} ${(430 + 900 * Math.sin(b)).toFixed(1)} Z"/>`
  }).join('')
  return svg(`<svg xmlns="http://www.w3.org/2000/svg" width="${n(W)}" height="${n(H)}" viewBox="0 0 ${W} ${H}">
<defs>
<radialGradient id="g" cx="270" cy="432" r="300" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#e9c862" stop-opacity=".2"/><stop offset="1" stop-color="#e9c862" stop-opacity="0"/></radialGradient>
<radialGradient id="r" cx="270" cy="430" r="480" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f3d570" stop-opacity=".09"/><stop offset="1" stop-color="#f3d570" stop-opacity="0"/></radialGradient>
</defs>
<rect width="${W}" height="${H}" fill="#070706"/>
<rect width="${W}" height="${H}" fill="url(#g)"/>
<g fill="url(#r)">${raios}</g>
<g fill="none" stroke="${L}" stroke-width="2">
<rect x="28" y="28" width="484" height="904" rx="3"/><line x1="28" y1="430" x2="512" y2="430"/><circle cx="270" cy="430" r="118"/>
<path d="M140 28 V112 H400 V28"/><path d="M206 28 V60 H334 V28"/><path d="M243.2 112 A36 36 0 0 0 296.8 112"/>
<path d="M140 932 V848 H400 V932"/><path d="M206 932 V900 H334 V932"/><path d="M243.2 848 A36 36 0 0 1 296.8 848"/>
<path d="M28 42 A14 14 0 0 0 42 28 M498 28 A14 14 0 0 0 512 42 M512 918 A14 14 0 0 0 498 932 M42 932 A14 14 0 0 0 28 918"/>
</g><circle cx="270" cy="430" r="3.5" fill="${L}"/>
</svg>`)
}

/** O escudo metálico da carta (mesmo desenho do componente Carta). */
function escudo(t: (typeof METAL)['ouro'], w: number, h: number) {
  const raios = t.premium
    ? `<g opacity=".22" fill="#fff">${Array.from({ length: 14 }, (_, i) => {
        const a = (i * Math.PI) / 7
        return `<path d="M162 100 L${(162 + 300 * Math.cos(a)).toFixed(1)} ${(100 + 300 * Math.sin(a)).toFixed(1)} L${(162 + 300 * Math.cos(a + 0.1)).toFixed(1)} ${(100 + 300 * Math.sin(a + 0.1)).toFixed(1)} Z"/>`
      }).join('')}</g>
<ellipse cx="162" cy="100" rx="120" ry="100" fill="url(#r)"/>
<path d="M0 120 L70 40 L95 60 L20 150Z M210 20 L260 0 L260 60Z" fill="#fff" opacity=".18"/>`
    : ''
  const bordas = t.premium
    ? `<path d="${FORMA}" fill="none" stroke="#8a6410" stroke-width="1.6" transform="${DENTRO(0.955)}"/><path d="${FORMA}" fill="none" stroke="#fff3b0" stroke-width="1" opacity=".8" transform="${DENTRO(0.94)}"/>`
    : `<path d="${FORMA}" fill="none" stroke="${t.linha}" stroke-width="1.2" transform="${DENTRO(0.93)}"/>`
  return svg(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 260 370" preserveAspectRatio="none">
<defs>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.a}"/><stop offset=".45" stop-color="${t.b}"/><stop offset="${t.d ? 0.78 : 1}" stop-color="${t.c}"/>${t.d ? `<stop offset="1" stop-color="${t.d}"/>` : ''}</linearGradient>
<linearGradient id="s" x1="0" y1="0" x2="1" y2=".6"><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".35"/><stop offset=".62" stop-color="#fff" stop-opacity="0"/></linearGradient>
<radialGradient id="r" cx=".62" cy=".26" r=".55"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<clipPath id="c"><path d="${FORMA}"/></clipPath>
</defs>
<path d="${FORMA}" fill="url(#g)"/>
<g clip-path="url(#c)">${raios}
<rect x="0" y="172" width="260" height="200" fill="${t.base}" opacity="${t.premium ? 0.75 : 0.55}"/>
${t.premium ? '<rect x="0" y="172" width="260" height="1.5" fill="#fff6c0" opacity=".9"/>' : ''}
<rect x="0" y="0" width="260" height="370" fill="url(#s)"/>
</g>
<path d="${FORMA}" fill="none" stroke="${t.premium ? '#fff4b8' : 'rgba(255,255,255,.55)'}" stroke-width="${t.premium ? 4 : 2}"/>
${bordas}
</svg>`)
}

export async function desenharArte(dados: NonNullable<Awaited<ReturnType<typeof carregarCraque>>>, config: { nome_grupo: string }, logoSrc: string, origem: string) {

  const c = dados.craque
  const t = METAL[dados.nivel]
  const CW = 286 // largura da carta na arte
  const CH = Math.round(CW * (370 / 260))
  const k = (CW / 260) * S
  const nome = c.nome.toUpperCase()
  const mvp = dados.titulos
  const tema = temaDe(c.avatar)

  const [fonts, foto, logo] = await Promise.all([
    carregarFontes(),
    ehFoto(c.avatar) ? imagem(c.avatar, origem, Math.round(122 * k)) : Promise.resolve(null),
    logoPng(logoSrc, origem, 160),
  ])

  const caixas = [
    { icone: estrela('#e2bd55'), rotulo: 'PONTOS NO DIA', valor: String(c.pts) },
    { icone: coroa('#e2bd55'), rotulo: 'VEZES CRAQUE', valor: `${mvp}×`, ouro: true },
    { icone: barras('#e2bd55'), rotulo: 'MÉDIA / RODADA', valor: dados.mediaFmt },
  ]
  const stat = (v: number, r: string) => (
    <div key={r} style={{ display: 'flex', alignItems: 'baseline', gap: 6 * k, lineHeight: 1.05 }}>
      <span style={{ fontSize: 24 * k, fontWeight: 800 }}>{v}</span>
      <span style={{ fontSize: 19 * k, fontWeight: 600 }}>{r}</span>
    </div>
  )

  return new ImageResponse(
    (
      <div style={{ width: n(W), height: n(H), display: 'flex', position: 'relative', fontFamily: 'Cond', color: '#f5f1e4', background: '#070706' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={fundo()} width={n(W)} height={n(H)} alt="" style={{ position: 'absolute', left: 0, top: 0 }} />

        {/* Topo: escudo + rodada */}
        <div style={{ position: 'absolute', top: n(58), left: 0, right: 0, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: n(10) }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {logo && <img src={logo} width={n(34)} height={n(34)} alt="" />}
          <div style={{ display: 'flex', alignItems: 'center', gap: n(6), fontWeight: 800, fontSize: n(18), letterSpacing: n(2), color: '#f0cf6a' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={coroa('#f0cf6a')} width={n(15)} height={n(15)} alt="" />
            <span>CRAQUE DA RODADA {c.numero}</span>
            <span style={{ color: 'rgba(245,241,228,.6)', fontWeight: 700 }}>· {ddmm(c.data)}</span>
          </div>
        </div>

        {/* Título */}
        <div style={{ position: 'absolute', top: n(112), left: 0, width: n(W), display: 'flex', justifyContent: 'center' }}>
          <span style={{ fontSize: n(76), fontWeight: 900, lineHeight: 1, whiteSpace: 'nowrap', transform: 'scaleX(0.75)', color: 'rgba(0,0,0,.5)', textShadow: `0 0 ${n(26)}px rgba(233,200,98,.6)` }}>MAN OF THE MATCH</span>
        </div>
        <div style={{ position: 'absolute', top: n(108), left: 0, width: n(W), display: 'flex', justifyContent: 'center' }}>
          <span
            style={{
              fontSize: n(76),
              transform: 'scaleX(0.75)',
              whiteSpace: 'nowrap',
              fontWeight: 900,
              lineHeight: 1,
              color: 'transparent',
              backgroundImage: 'linear-gradient(135deg, #fff4b8 0%, #e9c862 30%, #9a7114 55%, #f3d570 75%, #c99a2e 100%)',
              backgroundClip: 'text',
            }}
          >
            MAN OF THE MATCH
          </span>
        </div>

        {/* Carta */}
        <div style={{ position: 'absolute', top: n(226), left: n((W - CW) / 2), width: n(CW), height: n(CH), display: 'flex', color: t.fg }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={escudo(t, n(CW), n(CH))} width={n(CW)} height={n(CH)} alt="" style={{ position: 'absolute', left: 0, top: 0 }} />

          {/* Overall, posição e escudo */}
          <div style={{ position: 'absolute', left: 34 * k, top: 44 * k, width: 54 * k, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <span style={{ fontSize: 50 * k, fontWeight: 800, lineHeight: 0.85 }}>{dados.ovr}</span>
            <div style={{ width: '100%', height: S, background: t.linha, margin: `${6 * k}px 0` }} />
            <span style={{ fontSize: 18 * k, fontWeight: 700, lineHeight: 1 }}>{dados.posicao}</span>
            <div style={{ width: '100%', height: S, background: t.linha, margin: `${6 * k}px 0` }} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {logo && <img src={logo} width={34 * k} height={34 * k} alt="" />}
          </div>

          {/* Foto em círculo */}
          <div
            style={{
              position: 'absolute', left: 101 * k - 4.5 * k, top: 38 * k - 4.5 * k, width: 131 * k, height: 131 * k, borderRadius: 999,
              background: t.linha, display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: `0 ${8 * k}px ${18 * k}px rgba(0,0,0,.35)`,
            }}
          >
            <div style={{ width: 128 * k, height: 128 * k, borderRadius: 999, background: t.premium ? '#fff4b8' : 'rgba(255,255,255,.7)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {foto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={foto} width={122 * k} height={122 * k} alt="" style={{ borderRadius: 999 }} />
              ) : (
                <div
                  style={{
                    width: 122 * k, height: 122 * k, borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 46 * k, fontWeight: 800, background: tema?.bg ?? '#2a2a27', color: tema?.fg ?? '#f5f5f0',
                  }}
                >
                  {iniciais(c.nome)}
                </div>
              )}
            </div>
          </div>

          {mvp > 0 && (
            <div
              style={{
                position: 'absolute', right: 24 * k, top: 134 * k, height: 32 * k, padding: `0 ${12 * k}px 0 ${9 * k}px`, gap: 4 * k,
                display: 'flex', alignItems: 'center', borderRadius: 999, color: '#fde819', fontSize: 18 * k, fontWeight: 800,
                background: 'linear-gradient(180deg, #2a2a27, #0b0b0a)', boxShadow: `0 ${4 * k}px ${10 * k}px rgba(0,0,0,.35)`,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={coroa('#fde819')} width={19 * k} height={19 * k} alt="" />
              <span>{mvp}× MVP</span>
            </div>
          )}

          {/* Nome: diminui a fonte em vez de cortar */}
          <div
            style={{
              position: 'absolute', left: 28 * k, right: 28 * k, top: 174 * k, paddingBottom: 4 * k, display: 'flex', justifyContent: 'center',
              borderBottom: `${S}px solid ${t.linha}`, fontWeight: 800, lineHeight: 1.15,
              fontSize: (nome.length > 16 ? 19 : nome.length > 13 ? 21 : nome.length > 11 ? 24 : nome.length > 8 ? 28 : 32) * k,
            }}
          >
            <span style={{ whiteSpace: 'nowrap' }}>{nome}</span>
          </div>

          {/* Números em duas colunas */}
          <div style={{ position: 'absolute', left: 48 * k, right: 44 * k, top: 218 * k, display: 'flex', gap: 16 * k }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 * k, flex: 1 }}>
              {stat(c.gols, 'GOL')}
              {stat(c.assist, 'AST')}
            </div>
            <div style={{ width: S, background: t.linha }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 * k, flex: 1 }}>
              {stat(c.v, 'VIT')}
              {stat(c.pts, 'PTS')}
            </div>
          </div>

          {/* Pé da carta: uma coroa por MVP (até 3) */}
          <div style={{ position: 'absolute', left: 0, right: 0, top: 304 * k, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 3 * k }}>
            {mvp > 3 ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={coroa(t.fg)} width={22 * k} height={22 * k} alt="" />
                <span style={{ fontSize: 20 * k, fontWeight: 800 }}>×{mvp}</span>
              </>
            ) : mvp > 0 ? (
              // eslint-disable-next-line @next/next/no-img-element
              Array.from({ length: mvp }, (_, i) => <img key={i} src={coroa(t.fg)} width={22 * k} height={22 * k} alt="" />)
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={estrela(t.fg)} width={22 * k} height={22 * k} alt="" />
            )}
          </div>
        </div>

        {/* Uma caixa por número */}
        <div style={{ position: 'absolute', left: n(44), right: n(44), top: n(688), display: 'flex', gap: n(8) }}>
          {caixas.map((b) => (
            <div
              key={b.rotulo}
              style={{
                flex: 1, display: 'flex', flexDirection: 'column', gap: n(6), borderRadius: n(16), padding: `${n(13)}px ${n(12)}px ${n(12)}px`,
                background: 'linear-gradient(180deg, rgba(255,255,255,.06), rgba(255,255,255,.02))', border: `${S}px solid rgba(245,241,228,.12)`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: n(6) }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={b.icone} width={n(14)} height={n(14)} alt="" />
                <span style={{ fontWeight: 700, fontSize: n(13), letterSpacing: n(0.8), color: 'rgba(245,241,228,.6)', whiteSpace: 'nowrap' }}>{b.rotulo}</span>
              </div>
              <span style={{ fontWeight: 900, fontSize: n(46), lineHeight: 0.95, color: b.ouro ? '#f0cf6a' : '#fffaf0' }}>{b.valor}</span>
            </div>
          ))}
        </div>

        {/* Assinatura */}
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: n(73), display: 'flex', justifyContent: 'center', alignItems: 'center', gap: n(8) }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {logo && <img src={logo} width={n(26)} height={n(26)} alt="" />}
          <span style={{ fontWeight: 800, fontSize: n(19), letterSpacing: n(1.5), color: '#fffaf0' }}>{config.nome_grupo.toUpperCase()}</span>
        </div>
      </div>
    ),
    { width: n(W), height: n(H), fonts: await Promise.resolve(fonts), headers: { 'Cache-Control': 'private, no-store' } },
  )
}
