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
  populacao: { meta: Meta; municipios: Populacao[]; idades: Faixa[] }
  orcamento: { meta: Meta; municipios: Orcamento[]; ausencias: string[] }
  rio: { meta: Meta; estacoes: Estacao[] }
  queimadas: Queimadas
  /** Milímetros por mês; null quando faltou medição em algum dia. */
  chuva: { meta: Meta; estacao: { codigo: string; nome: string; municipio: string }; anos: Record<string, (number | null)[]> }
  guarana: { meta: Meta; anos: { ano: number; toneladas: number; hectares: number; amazonas: number }[] }
  servicos: { conferido_em: string; grupos: GrupoServicos[] }
  nascimentos: { meta: Meta; municipios: Nascimentos[] }
  saneamento: { meta: Meta; municipios: Saneamento[] }
  economia: Economia
  ideb: { meta: Meta; etapas: Record<EtapaIdeb, Ideb[]> }
  mortalidade: { meta: Meta; locais: { nome: string; anos: Record<string, number> }[] }
  vacinacao: { meta: Meta; metas: Record<string, number>; locais: { nome: string; vacinas: Record<string, Record<string, number>> }[] }
}

export const ETAPAS_IDEB = { anos_iniciais: 'Anos iniciais (1º ao 5º)', anos_finais: 'Anos finais (6º ao 9º)', ensino_medio: 'Ensino médio' }
export type EtapaIdeb = keyof typeof ETAPAS_IDEB
/** Notas de 0 a 10 por rede (Pública, Municipal, Estadual, Federal) e por ano. */
export type Ideb = { codigo: string; nome: string; redes: Record<string, Record<string, number>> }

export type Nascimentos = { codigo: string; nome: string; anos: { ano: number; total: number; mae_ate_19: number; idade_ignorada: number }[] }

/** Nomes, na ordem de exibição, das categorias de cada tema do saneamento. */
export const SANEAMENTO = {
  agua: { titulo: 'De onde vem a água', itens: { rede: 'Rede geral', poco: 'Poço ou nascente', rio: 'Rio, igarapé ou lago', outra: 'Outra forma' } },
  esgoto: {
    titulo: 'Para onde vai o esgoto',
    itens: { rede: 'Rede ou fossa ligada à rede', fossa_septica: 'Fossa séptica', fossa_rudimentar: 'Fossa rudimentar ou buraco', a_ceu_aberto: 'Vala, rio ou outra forma', sem_banheiro: 'Sem banheiro nem sanitário' },
  },
  lixo: { titulo: 'O que se faz com o lixo', itens: { coletado: 'Coletado', queimado: 'Queimado em casa', enterrado: 'Enterrado em casa', jogado: 'Jogado em terreno ou área pública', outro: 'Outro destino' } },
}
export type TemaSaneamento = keyof typeof SANEAMENTO
export type Saneamento = { codigo: string; nome: string; domicilios: number } & Record<TemaSaneamento, Record<string, number>>

export const SETORES = {
  publico: 'Administração, educação e saúde públicas',
  servicos: 'Comércio e serviços',
  agropecuaria: 'Agropecuária',
  industria: 'Indústria',
  impostos: 'Impostos sobre produtos',
}
export type Economia = {
  meta: Meta
  /** Em reais da época. Os setores saem anos depois do total; até lá são null. */
  pib: ({ ano: number; total: number } & Record<keyof typeof SETORES, number | null>)[]
  lavouras: { ano: number; itens: { nome: string; unidade: string; quantidade: number; valor: number }[] }
  rebanho: { ano: number; itens: { nome: string; cabecas: number }[] }
}

/** Mães com menos de 20 anos, em % dos nascimentos com idade informada. */
export const maesAdolescentes = (a: Nascimentos['anos'][number]) => porcento(a.mae_ate_19, a.total - a.idade_ignorada)

export type Servico = {
  nome: string
  telefones?: string[]
  whatsapp?: string
  endereco?: string
  horario?: string
  nota?: string
  fonte: string
  url: string
}
export type GrupoServicos = { nome: string; nota?: string; itens: Servico[] }

export type Populacao = { codigo: string; nome: string; censos: Record<string, number>; estimativas: Record<string, number> }
export type Faixa = { faixa: string; homens: number; mulheres: number }
export type Contas = { ano: number; despesa: number; receita: number; transferencias: number; funcoes: Record<string, number> }
export type Orcamento = { codigo: string; nome: string; anos: Contas[] }
export type Queimadas = {
  meta: Meta
  /** Data do foco mais recente nos arquivos. */
  ate: string
  anual_ate: number
  municipios: { codigo: string; nome: string; anos: Record<string, number[]> }[]
}
export type Marca = { data: string; cm: number }
export type Estacao = {
  codigo: string
  nome: string
  municipio: string
  rio: string
  inicio: number
  maior: Marca
  menor: Marca
  /** Mínimo, mediana e máximo de cada um dos 365 dias, em anos anteriores. */
  faixa: [number, number, number][]
  recente: [string, number][]
}

/** Posição de 0 a 364. Em ano bissexto, 29/2 usa a posição de 28/2. */
export function diaDoAno(iso: string) {
  const [, mes, dia] = iso.split('-').map(Number)
  return Date.UTC(2001, mes - 1, mes === 2 ? Math.min(dia, 28) : dia) / 864e5 - Date.UTC(2001, 0, 1) / 864e5
}

export function ultimaMedicao({ recente, faixa }: Estacao) {
  const [dia, cm] = recente.at(-1)!
  const [minimo, mediana, maximo] = faixa[diaDoAno(dia)]
  return { dia, cm, minimo, mediana, maximo }
}

/** Texto curto que situa a última medição na história da estação. */
export function situacao({ cm, minimo, mediana, maximo }: ReturnType<typeof ultimaMedicao>) {
  if (cm > maximo) return 'acima do maior valor já medido nesta época'
  if (cm < minimo) return 'abaixo do menor valor já medido nesta época'
  const diferenca = cm - mediana
  if (Math.abs(diferenca) < 10) return 'perto do normal para a época'
  return `${metros(Math.abs(diferenca))} ${diferenca > 0 ? 'acima' : 'abaixo'} do normal para a época`
}

export const ultimoAno = <T>(porAno: Record<string, T>) => Math.max(...Object.keys(porAno).map(Number))
export const decimal = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
export const metros = (cm: number) => `${(cm / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} m`
export const milhoes = (reais: number) => `R$ ${(reais / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`
/** Como `milhoes`, mas não arredonda valores pequenos para zero. */
export const reais = (v: number) => (v >= 1e6 ? milhoes(v) : `R$ ${Math.round(v / 1000).toLocaleString('pt-BR')} mil`)

export type Filtros = { busca: string; rede: string; zona: string; etapa: string; internet: string }
export const SEM_FILTRO: Filtros = { busca: '', rede: '', zona: '', etapa: '', internet: '' }

const semAcento = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Lê os filtros do endereço, para que uma busca possa ser compartilhada. */
export function filtrosDaUrl(params: URLSearchParams): Filtros {
  return Object.fromEntries(Object.keys(SEM_FILTRO).map((k) => [k, params.get(k) ?? ''])) as Filtros
}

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

export const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
export const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

/** Média de chuva de cada mês, ignorando os meses sem medição completa. */
export function mediaMensal(anos: (number | null)[][]) {
  return MESES.map((_, i) => {
    const medidos = anos.map((m) => m[i]).filter((v) => v !== null)
    return medidos.length ? soma(medidos) / medidos.length : 0
  })
}

/** Endereço de chamada: códigos de três dígitos ficam como estão; os demais levam o código do país. */
export const discar = (telefone: string) => {
  const digitos = telefone.replace(/\D/g, '')
  return digitos.length > 3 ? `+55${digitos}` : digitos
}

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

/** Meses inteiros do ano de `ate`: o mês em curso fica fora das comparações. */
export function mesesCompletos(ate: string) {
  const fim = new Date(`${ate}T00:00:00Z`)
  const mes = fim.getUTCMonth()
  return new Date(fim.getTime() + 864e5).getUTCMonth() === mes ? mes : mes + 1
}
