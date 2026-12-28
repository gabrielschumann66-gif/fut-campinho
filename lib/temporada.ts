/**
 * Temporada de 2 meses. A 1ª começou em 30/11/2026 e o ranking zera no dia 30, mês sim, mês não
 * (30/01, 30/03, 30/05...). Mesma conta de public.temporada_de (migration 0019).
 */
export const temporadaDe = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  const meses = y * 12 + m - (2026 * 12 + 11) - (d < 30 ? 1 : 0)
  return Math.max(1, 1 + Math.floor(meses / 2))
}

/** Hoje em Brasília: o servidor roda em UTC e viraria a temporada 3 horas antes. */
export const temporadaAtual = () =>
  temporadaDe(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date()))

/** Dia em que o ranking da temporada zera (YYYY-MM-30). */
export const fimDaTemporada = (n: number) => {
  const meses = 2026 * 12 + 10 + n * 2
  return `${Math.floor(meses / 12)}-${String((meses % 12) + 1).padStart(2, '0')}-30`
}

/** Dias até o ranking zerar. */
export const diasParaFim = (n: number) => {
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
  return Math.max(0, Math.round((Date.parse(fimDaTemporada(n)) - Date.parse(hoje)) / 86400000))
}
