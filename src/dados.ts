export type Meta = {
  fonte: string
  url: string
  ano_referencia: number | string
  coletado_em: string
  verificado_em: string
}

export const ETAPAS = {
  infantil: 'Educação infantil',
  fundamental: 'Ensino fundamental',
  medio: 'Ensino médio',
  eja: 'Jovens e adultos (EJA)',
}
export type Etapa = keyof typeof ETAPAS

export const INFRA = {
  agua_potavel: 'Água potável',
  energia_rede: 'Energia da rede pública',
  internet: 'Internet',
  informatica: 'Laboratório de informática',
  biblioteca: 'Biblioteca',
  quadra: 'Quadra de esportes',
}
export type Infra = keyof typeof INFRA

export type Escola = {
  codigo: string
  nome: string
  rede: string
  zona: string
  terra_indigena: boolean
  matriculas: number
  etapas: Record<Etapa, number>
  infra: Record<Infra, boolean>
}

export type Ano = {
  ano: number
  escolas: number
  matriculas: number
  etapas: Record<Etapa, number>
  com_internet: number
  rurais: number
  origem: { url: string; coletado_em: string }
}

export type Dados = {
  escolas: { meta: Meta; dados: Escola[] }
  serie: { meta: Meta; dados: Ano[] }
}

export type Filtros = { busca: string; rede: string; zona: string; etapa: string; internet: string }
export const SEM_FILTRO: Filtros = { busca: '', rede: '', zona: '', etapa: '', internet: '' }

const semAcento = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function filtrar(escolas: Escola[], f: Filtros) {
  const termos = semAcento(f.busca).split(/\s+/)
  return escolas.filter(
    (e) =>
      termos.every((t) => semAcento(e.nome).includes(t)) &&
      (!f.rede || e.rede === f.rede) &&
      (!f.zona || (f.zona === 'indigena' ? e.terra_indigena : e.zona === f.zona)) &&
      (!f.etapa || e.etapas[f.etapa as Etapa] > 0) &&
      (!f.internet || e.infra.internet === (f.internet === 'sim')),
  )
}

export const soma = (valores: number[]) => valores.reduce((a, b) => a + b, 0)
export const numero = (n: number) => n.toLocaleString('pt-BR')
export const porcento = (parte: number, total: number) => (total ? Math.round((100 * parte) / total) : 0)
export const data = (iso: string) => iso.split('-').reverse().join('/')

export type Celula = string | number
export type Tabela = { colunas: string[]; linhas: Celula[][] }

/** Ponto e vírgula e BOM: o formato que o Excel em português abre com acentos. */
export function paraCsv({ colunas, linhas }: Tabela, meta: Meta) {
  const campo = (c: Celula) => {
    const texto = String(c)
    return /[;"\n]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto
  }
  const comFonte = [
    [...colunas, 'Fonte', 'Endereço da fonte', 'Coletado em'],
    ...linhas.map((l) => [...l, meta.fonte, meta.url, data(meta.coletado_em)]),
  ]
  return '\uFEFF' + comFonte.map((l) => l.map(campo).join(';')).join('\r\n') + '\r\n'
}
