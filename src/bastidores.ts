/** Por coleta: dia, segundos e se deu certo, da mais antiga para a mais nova. */
export type Partes = Record<string, [string, number, boolean][]>
export type Execucao = { name: string; event: string; status: string; conclusion: string | null; run_started_at: string; updated_at: string; html_url: string }

export const duracao = (s: number) => (s < 60 ? `${s} s` : s < 3600 ? `${Math.round(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min`)

export function resumirColetas(partes: Partes) {
  return Object.entries(partes).map(([nome, vezes]) => {
    const [dia, segundos, ok] = vezes.at(-1)!
    const certas = vezes.filter((v) => v[2]).map((v) => v[1]).sort((a, b) => a - b)
    return { nome, dia, segundos, ok, comum: certas.length ? certas[Math.floor(certas.length / 2)] : null, falhas: vezes.filter((v) => !v[2]).length, vezes: vezes.length }
  }).sort((a, b) => Number(a.ok) - Number(b.ok) || b.segundos - a.segundos)
}

const RESULTADO: Record<string, string> = { success: 'Deu certo', cancelled: 'Cancelada', skipped: 'Pulada' }
/** A API devolve da mais nova para a mais antiga. */
export function resumirExecucoes(lista: Execucao[]) {
  return [...new Set(lista.map((e) => e.name))].map((nome) => {
    const vezes = lista.filter((e) => e.name === nome)
    const [u] = vezes
    return {
      nome, url: u.html_url, dia: u.run_started_at.slice(0, 10), segundos: Math.max(0, Math.round((Date.parse(u.updated_at) - Date.parse(u.run_started_at)) / 1000)),
      resultado: u.status !== 'completed' ? 'Em andamento' : RESULTADO[u.conclusion ?? ''] ?? 'Falhou',
      falhas: vezes.filter((e) => e.status === 'completed' && !((e.conclusion ?? '') in RESULTADO)).length, vezes: vezes.length,
    }
  })
}
