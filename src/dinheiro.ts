import { soma, type Compra, type Dados } from './dados.ts'

/** Para que serve cada repasse, em palavras do dia a dia. */
export const PARA_QUE: Record<string, string> = {
  'Fundeb': 'Escolas: salário de professores e manutenção do ensino.',
  'Fundo de Participação dos Municípios': 'Parte dos impostos federais. A prefeitura decide onde usar, respeitando os mínimos de saúde e educação.',
  'Saúde': 'Postos, equipes, remédios e atendimento. Só pode ser gasto com saúde.',
  'Assistência social': 'CRAS, CREAS e programas para famílias em dificuldade. Não inclui o Bolsa Família, que vai direto para as pessoas.',
  'Merenda, transporte e outros da educação': 'Programas da educação fora do Fundeb, como o salário-educação.',
  'Royalties e impostos divididos': 'Parte do petróleo, da mineração, dos combustíveis e do imposto sobre a terra rural.',
  'Outros repasses': 'Convênios, obras e o que não cabe nos outros grupos.',
}

export const anosDe = (chaves: string[]) => [...new Set(chaves.map((c) => c.slice(0, 4)))].sort().reverse()

/** Soma de cada tipo de repasse nos meses do ano, do maior para o menor. */
export function repassesDoAno({ meses }: Dados['repasses'], ano: string) {
  const doAno = Object.entries(meses).filter(([m]) => m.startsWith(ano))
  const tipos = [...new Set(doAno.flatMap(([, t]) => Object.keys(t)))]
  const itens = tipos.map((nome) => ({ nome, valor: soma(doAno.map(([, t]) => t[nome] ?? 0)) })).sort((a, b) => b.valor - a.valor)
  return { meses: doAno.map(([m, t]) => ({ mes: Number(m.slice(5)), total: soma(Object.values(t)) })), itens, total: soma(itens.map((i) => i.valor)) }
}

export const todasAsCompras = ({ trimestres }: Dados['compras']): Compra[] => Object.values(trimestres).flat()

/** Processo revogado, anulado ou suspenso continua na lista, mas não entra na soma. */
export const vale = (c: Compra) => c.situacao.startsWith('Divulgada')

const semAcento = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Compras do ano com todas as palavras buscadas, da mais cara para a mais barata; sem resultado ficam no fim. */
export function procurar(compras: Compra[], ano: string, busca: string) {
  const termos = semAcento(busca).split(/\s+/)
  return compras.filter((c) => c.data.startsWith(ano) && termos.every((t) => semAcento(`${c.objeto} ${c.modalidade}`).includes(t)))
    .sort((a, b) => (b.homologado ?? 0) - (a.homologado ?? 0) || (b.estimado ?? 0) - (a.estimado ?? 0))
}
