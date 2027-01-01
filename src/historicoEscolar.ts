import type { Meta } from './dados.ts'

/** Em cada ano e escola: matrículas e um caractere por item (1 tem, 0 não tem, - sem resposta). */
export type HistoricoEscolar = { meta: Meta; itens: string[]; nomes: Record<string, string>; anos: Record<string, Record<string, [number, string]>> }

export const ITENS: Record<string, string> = {
  internet: 'Internet', agua: 'Abastecimento de água', energia: 'Energia elétrica', esgoto: 'Algum tipo de esgoto', banheiro: 'Banheiro',
  biblioteca: 'Biblioteca', quadra: 'Quadra de esportes', informatica: 'Laboratório de informática',
}

/** Parte das escolas com o item em cada ano. Ano em que menos de 9 em cada 10 responderam fica de fora. */
export function evolucao({ itens, anos }: HistoricoEscolar, item: string) {
  const i = itens.indexOf(item)
  return Object.entries(anos).flatMap(([ano, escolas]) => {
    const todas = Object.values(escolas)
    const respostas = todas.map(([, s]) => s[i]).filter((c) => c !== '-')
    if (respostas.length < todas.length * 0.9) return []
    const tem = respostas.filter((c) => c === '1').length
    return [{ ano, tem, total: respostas.length, parte: Math.round((100 * tem) / respostas.length) }]
  })
}

export function daEscola({ itens, anos }: HistoricoEscolar, codigo: string) {
  return Object.entries(anos).flatMap(([ano, escolas]) => {
    const e = escolas[codigo]
    return e ? [{ ano, matriculas: e[0], itens: Object.fromEntries(itens.map((nome, i) => [nome, e[1][i]])) as Record<string, string> }] : []
  })
}

/** O que mudou entre a primeira e a última resposta de cada item. */
export function mudancasDaEscola(linhas: ReturnType<typeof daEscola>) {
  return Object.entries(ITENS).flatMap(([item, nome]) => {
    const respostas = linhas.filter((l) => l.itens[item] !== '-')
    if (respostas.length < 2 || respostas[0].itens[item] === respostas.at(-1)!.itens[item]) return []
    const agora = respostas.at(-1)!.itens[item]
    // Volta do fim até a resposta mudar: é o começo da situação atual.
    let i = respostas.length - 1
    while (i > 0 && respostas[i - 1].itens[item] === agora) i--
    return [{ nome, ganhou: agora === '1', desde: respostas[i].ano }]
  })
}
