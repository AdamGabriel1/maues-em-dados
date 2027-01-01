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
  saude_rede: {
    meta: Meta
    unidades: Unidade[]
    leitos: { mes: string; total: number; sus: number } | null
    equipes: Record<string, { mes: number; saude_da_familia: number; ribeirinhas: number; atencao_primaria: number }>
  }
  /** Reais por mês ("2026-01") e tipo, só para órgãos municipais. */
  repasses: { meta: Meta; meses: Record<string, Record<string, number>>; emendas: { ano: number; autor: string; tipo: string; destino: string; valor: number }[] }
  compras: { meta: Meta; cnpj: string; trimestres: Record<string, Compra[]> }
  /** Pontos em [longitude, latitude]; escolas pelo código do INEP. */
  locais: {
    meta: Meta
    contorno: [number, number][]
    pontos_escolas: Record<string, [number, number]>
    atendimento: { cnes: number; nome: string; tipo: string; lon: number; lat: number }[]
  }
  /** Para cada dia verificado, as fontes que não responderam. */
  monitor: { meta: Meta; fontes: string[]; dias: Record<string, string[]> }
  caged: { meta: Meta; meses: Record<string, Movimento>; setores_12_meses: Record<string, Movimento> }
  emprego: {
    meta: Meta
    municipios: { codigo: string; nome: string; anos: Record<string, { unidades?: number; ocupados: number; assalariados: number; salario_medio?: number }> }[]
    setores: { ano: number; itens: { nome: string; pessoas: number }[] }
  }
  assistencia: { meta: Meta; municipios: { codigo: string; nome: string; anos: Record<string, Partial<Record<CampoAssistencia, { mes: number; valor: number }>>> }[] }
  eleicoes: { meta: Meta; eleicoes: Eleicao[] }
  energia: { meta: Meta; anos: Record<string, { conjunto: string; meses: number; horas: number; vezes: number }> }
  seguranca: { meta: Meta; locais: { nome: string; homicidios: Record<string, number>; taxa: Record<string, number> }[] }
  infraestrutura: {
    meta: Meta
    municipios: {
      codigo: string
      nome: string
      frota: Record<string, Record<string, number>>
      internet: { total: number; sim: number }
      conexoes: Record<'banda_larga_fixa' | 'celular', Record<string, { mes: number; valor: number }>>
    }[]
  }
  vizinhos: { meta: Meta; municipios: { codigo: string; nome: string; ano: number; escolas: number; matriculas: number; com_internet: number; rurais: number }[] }
}

/** `homologado` é o valor vencedor, não o que foi pago. `id` é "ano/número" no PNCP. */
export type Compra = {
  id: string
  data: string
  modalidade: string
  objeto: string
  estimado: number | null
  homologado: number | null
  registro_de_precos: boolean
  situacao: string
}

export type Movimento = { admissoes: number; desligamentos: number }

/** Seções da CNAE, como o CAGED as identifica. */
export const SECOES: Record<string, string> = {
  A: 'Agropecuária, floresta e pesca', B: 'Indústrias extrativas', C: 'Indústria de transformação', D: 'Eletricidade e gás',
  E: 'Água, esgoto e resíduos', F: 'Construção', G: 'Comércio e oficinas', H: 'Transporte e correio', I: 'Alojamento e alimentação',
  J: 'Informação e comunicação', K: 'Finanças e seguros', L: 'Imobiliárias', M: 'Atividades profissionais e técnicas',
  N: 'Serviços administrativos', O: 'Administração pública', P: 'Educação', Q: 'Saúde e assistência', R: 'Cultura e esporte',
  S: 'Outros serviços', T: 'Serviços domésticos', U: 'Organismos internacionais',
}

export type Unidade = { cnes: number; tipo: string; publica: boolean; nome: string | null; local: string | null }
export type CampoAssistencia = 'familias_cadunico' | 'pessoas_cadunico' | 'familias_bolsa' | 'repasse_bolsa'
export type Eleicao = {
  ano: number
  comparecimento: { cargo: string; turno: number; aptos: number; comparecimento: number; abstencoes: number; brancos: number; nulos: number }[]
  prefeito: { turno: number; nome: string; partido: string; votos: number; eleito: boolean }[]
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
  extrativismo: Producao
  aquicultura: Producao
  pib_vizinhos: Record<string, Record<string, number>>
}
export type Producao = { ano: number; itens: { nome: string; unidade: string; quantidade: number; valor: number }[] }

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
/** `origens` é null antes de 2018, quando a receita era classificada de outro jeito. */
export type Contas = { ano: number; despesa: number; receita: number; transferencias: number; funcoes: Record<string, number>; origens: Record<string, number> | null }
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
export const reais = (v: number) => (v === 0 ? 'R$ 0' : v >= 1e6 ? milhoes(v) : `R$ ${Math.round(v / 1000).toLocaleString('pt-BR')} mil`)

export type Filtros = { busca: string; rede: string; zona: string; etapa: string; internet: string }
export const SEM_FILTRO: Filtros = { busca: '', rede: '', zona: '', etapa: '', internet: '' }

export const semAcento = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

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

/** O robô coleta uma vez por mês: passou de dois meses e meio, alguma coisa parou. */
export const desatualizado = (coletadoEm: string, agora = Date.now()) => agora - Date.parse(coletadoEm) > 75 * 864e5

export type Serie = { id: string; nome: string; unidade: string; rota: string; meta: Meta; anos: Record<string, number> }

const porAno = <T extends { ano: number }>(itens: T[], valor: (item: T) => number | null | undefined) =>
  Object.fromEntries(itens.flatMap((i) => {
    const v = valor(i)
    return v == null ? [] : [[String(i.ano), v]]
  }))

/** Só entram anos com os 12 meses: um ano pela metade pareceria queda. */
const anosInteiros = <T>(anos: Record<string, T>, valor: (item: T) => number | null) =>
  Object.fromEntries(Object.entries(anos).flatMap(([a, item]) => {
    const v = valor(item)
    return v === null ? [] : [[a, v]]
  }))

/**
 * As séries anuais de Maués, todas no mesmo formato. Alimenta a página "O que mudou" e o histórico da API.
 * O ano em curso fica de fora nas séries que se acumulam ao longo do ano.
 */
export function series(d: Dados): Serie[] {
  const anoFocos = d.queimadas.anual_ate
  const s = (id: string, nome: string, unidade: string, rota: string, meta: Meta, anos: Record<string, number>): Serie => ({ id, nome, unidade, rota, meta, anos })
  const assistencia = (campo: CampoAssistencia) =>
    anosInteiros(d.assistencia.municipios[0].anos, (a) => (a[campo]?.mes === 12 ? a[campo].valor : null))
  return [
    s('populacao', 'População estimada', 'pessoas', '/populacao', d.populacao.meta, d.populacao.municipios[0].estimativas),
    s('escolas', 'Escolas em atividade', 'escolas', '/escolas', d.serie.meta, porAno(d.serie.dados, (a) => a.escolas)),
    s('matriculas', 'Matrículas', 'matrículas', '/escolas', d.serie.meta, porAno(d.serie.dados, (a) => a.matriculas)),
    s('ideb_anos_iniciais', 'IDEB dos anos iniciais, rede pública', 'pontos', '/escolas', d.ideb.meta, d.ideb.etapas.anos_iniciais[0].redes['Pública'] ?? {}),
    s('mortalidade_infantil', 'Mortalidade infantil', 'por mil nascidos', '/saude', d.mortalidade.meta, d.mortalidade.locais[0].anos),
    s('homicidios', 'Homicídios', 'mortes', '/saude', d.seguranca.meta, d.seguranca.locais[0].homicidios),
    s('nascimentos', 'Nascimentos', 'bebês', '/populacao', d.nascimentos.meta, porAno(d.nascimentos.municipios[0].anos, (a) => a.total)),
    s('pib', 'PIB', 'reais', '/economia', d.economia.meta, porAno(d.economia.pib, (a) => a.total)),
    s('pessoas_ocupadas', 'Pessoas ocupadas em empresas e órgãos', 'pessoas', '/economia', d.emprego.meta,
      anosInteiros(d.emprego.municipios[0].anos, (a) => a.ocupados)),
    s('guarana', 'Guaraná colhido', 'toneladas', '/guarana', d.guarana.meta, porAno(d.guarana.anos, (a) => a.toneladas)),
    s('despesa', 'Despesa da prefeitura', 'reais', '/orcamento', d.orcamento.meta, porAno(d.orcamento.municipios[0].anos, (a) => a.despesa)),
    s('receita', 'Receita da prefeitura', 'reais', '/orcamento', d.orcamento.meta, porAno(d.orcamento.municipios[0].anos, (a) => a.receita)),
    s('familias_bolsa_familia', 'Famílias no Bolsa Família (dezembro)', 'famílias', '/assistencia', d.assistencia.meta, assistencia('familias_bolsa')),
    s('familias_cadunico', 'Famílias no CadÚnico (dezembro)', 'famílias', '/assistencia', d.assistencia.meta, assistencia('familias_cadunico')),
    s('veiculos', 'Veículos registrados', 'veículos', '/infraestrutura', d.infraestrutura.meta,
      anosInteiros(d.infraestrutura.municipios[0].frota, (a) => a.total)),
    s('horas_sem_luz', 'Horas sem energia por consumidor', 'horas', '/infraestrutura', d.energia.meta,
      anosInteiros(d.energia.anos, (a) => (a.meses === 12 ? a.horas : null))),
    s('chuva', 'Chuva na cidade', 'mm', '/chuva', d.chuva.meta,
      anosInteiros(d.chuva.anos, (meses) => (meses.includes(null) ? null : Math.round(soma(meses as number[]))))),
    s('focos_de_calor', 'Focos de calor', 'focos', '/queimadas', d.queimadas.meta,
      Object.fromEntries(Object.entries(d.queimadas.municipios[0].anos).filter(([a]) => Number(a) <= anoFocos).map(([a, m]) => [a, soma(m)]))),
  ]
}

/** Diferença entre os dois anos mais recentes da série. `anos` é quantos anos separam os dois. */
export function mudanca({ anos }: Serie) {
  const [antes, depois] = Object.keys(anos).sort().slice(-2)
  if (depois === undefined) return null
  return { antes, depois, de: anos[antes], para: anos[depois], variacao: anos[antes] ? (anos[depois] - anos[antes]) / anos[antes] : null }
}
