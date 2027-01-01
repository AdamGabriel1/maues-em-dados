import { semAcento, soma, type Meta } from './dados.ts'

export type Emendas = {
  meta: Meta
  especiais: { ano: number; autor: string; areas: string[]; valor: number; impedida: boolean; executado: number | null; declarado_em: string | null }[]
  convenios: { numero: string; publicado: string | null; objeto: string; valor: number }[]
  parcerias: { autor: string; destino: string; objeto: string; situacao: string; inicio: string | null; fim: string | null; valor: number }[]
}

const SIGLAS: [RegExp, string][] = [
  [/PISO DA ATENÇÃO PRIMÁRIA/, 'Reforço para os postos de saúde (atenção primária)'],
  [/MÉDIA E ALTA COMPLEXIDADE/, 'Reforço para hospital e especialistas (média e alta complexidade)'],
  [/Fundo Nacional de Assistência Social/, 'Reforço para a assistência social (SUAS)'],
]
/** Os três textos padrão do governo em palavras comuns; os outros ficam como a fonte escreveu. */
export const paraQue = (objeto: string) => SIGLAS.find(([r]) => r.test(objeto))?.[1] ?? objeto

/** A situação declarada pela prefeitura no TransfereGov. Não é conclusão do site. */
export function situacao({ impedida, executado, valor }: Emendas['especiais'][number]) {
  if (impedida) return 'Impedida: o dinheiro não foi liberado'
  if (executado === null) return 'Sem relatório publicado'
  if (executado === 0) return 'Prefeitura declarou que nada foi executado'
  return executado >= valor ? 'Prefeitura declarou tudo executado' : 'Prefeitura declarou parte executada'
}

/** O mesmo nome vem com e sem acento nas duas fontes. */
export function porAutor({ especiais, parcerias }: Emendas) {
  const itens = [...especiais.filter((e) => !e.impedida), ...parcerias]
  const chaves = [...new Set(itens.map((i) => semAcento(i.autor)))]
  return chaves.map((chave) => {
    const dele = itens.filter((i) => semAcento(i.autor) === chave)
    return { nome: dele.find((i) => /\P{ASCII}/u.test(i.autor))?.autor ?? dele[0].autor, valor: soma(dele.map((i) => i.valor)) }
  }).sort((a, b) => b.valor - a.valor)
}
