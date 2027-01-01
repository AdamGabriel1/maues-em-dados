import { DIAS_ATUAL } from './boletim.ts'
import { data, metros, mudanca, numero, reais, series, situacao, ultimaMedicao, type Dados, type Serie } from './dados.ts'

export type Cartao = { id: string; assunto: string; valor: string; detalhe: string; fonte: string; rota: string }

const escrever = (v: number, { unidade }: Serie) => (unidade === 'reais' ? reais(v) : v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }))

function comparar(s: Serie) {
  const m = mudanca(s)
  if (!m) return ''
  if (m.de === m.para) return ` Igual a ${m.antes}.`
  return ` Em ${m.antes}, ${m.de === 0 ? 'nenhum' : `era ${escrever(m.de, s)}`}.`
}

/** Um cartão por assunto, com o número mais novo e o anterior. */
export function cartoes(d: Dados, hoje = new Date()): Cartao[] {
  const rios = d.rio.estacoes.flatMap((e): Cartao[] => {
    const m = ultimaMedicao(e)
    if (hoje.getTime() - Date.parse(m.dia) > DIAS_ATUAL * 864e5) return [] // leitura velha circularia como notícia
    return [{ id: `rio-${e.codigo}`, assunto: `Rio ${e.rio} em ${e.nome}`, valor: metros(m.cm), detalhe: `Em ${data(m.dia)}, ${situacao(m)}. Não é aviso de cheia ou seca.`, fonte: d.rio.meta.fonte, rota: '/rios' }]
  })
  return [...rios, ...series(d).flatMap((s): Cartao[] => {
    const ano = Object.keys(s.anos).sort().at(-1)
    if (!ano) return []
    const unidade = s.unidade === 'reais' ? '' : `${s.unidade}, `
    const detalhe = `${unidade}em ${ano}.${comparar(s)}`
    return [{ id: s.id, assunto: s.nome, valor: escrever(s.anos[ano], s), detalhe: detalhe[0].toUpperCase() + detalhe.slice(1), fonte: s.meta.fonte, rota: s.rota }]
  })]
}

export const legenda = (c: Cartao) => `*${c.assunto}* (Maués)\n${c.valor}. ${c.detalhe}\nFonte: ${c.fonte}\nhttps://adamgabriel1.github.io/maues-em-dados/#${c.rota}`
export const tamanho = (bytes: number) => `${numero(Math.max(1, Math.round(bytes / 1024)))} kB`
