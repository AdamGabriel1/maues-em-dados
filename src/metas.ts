import { decimal, porcento, ultimoAno, type Dados, type Meta } from './dados.ts'

export type Alvo = {
  nome: string
  valor: number
  ano: string
  alvo: number
  /** Em mortalidade, quanto menor, melhor. */
  menor?: boolean
  unidade: '%' | 'pontos' | 'por mil'
  prazo: string
  aviso: string
  norma: string
  url: string
  meta: Meta
}

const PNE = { prazo: 'Era para 2021', norma: 'Lei 13.005/2014, meta 7', url: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2014/lei/l13005.htm' }
const SANEAMENTO = { prazo: 'Até o fim de 2033', norma: 'Lei 14.026/2020, art. 11-B', url: 'https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2020/lei/l14026.htm' }

export function metas({ ideb, saneamento, mortalidade, vacinacao }: Dados): Alvo[] {
  const recente = (anos: Record<string, number>) => { const ano = String(ultimoAno(anos)); return { ano, valor: anos[ano] } }
  const casas = saneamento.municipios[0]
  const censo = String(saneamento.meta.ano_referencia)
  const nota = (nome: string, etapa: keyof typeof ideb.etapas, alvo: number): Alvo => ({
    nome, alvo, unidade: 'pontos', ...PNE, ...recente(ideb.etapas[etapa][0].redes['Pública']), meta: ideb.meta,
    aviso: 'É a média que o país deveria alcançar, não uma meta feita para Maués. O plano de 2026 não traz meta de IDEB.',
  })
  return [
    nota('IDEB dos anos iniciais (1º ao 5º)', 'anos_iniciais', 6),
    nota('IDEB dos anos finais (6º ao 9º)', 'anos_finais', 5.5),
    nota('IDEB do ensino médio', 'ensino_medio', 5.2),
    {
      nome: 'Casas com água da rede', valor: porcento(casas.agua.rede, casas.domicilios), ano: censo, alvo: 99, unidade: '%', ...SANEAMENTO, meta: saneamento.meta,
      aviso: 'A meta é de água potável para 99% das pessoas. O Censo conta casas ligadas à rede e não mede se a água é potável.',
    },
    {
      nome: 'Casas com esgoto na rede', valor: porcento(casas.esgoto.rede, casas.domicilios), ano: censo, alvo: 90, unidade: '%', ...SANEAMENTO, meta: saneamento.meta,
      aviso: 'A meta é de coleta e tratamento. O Censo só mostra a coleta, então a situação real pode ser pior.',
    },
    {
      nome: 'Mortes de bebês antes de 1 ano', ...recente(mortalidade.locais[0].anos), alvo: 8, menor: true, unidade: 'por mil', prazo: 'Até 2030',
      norma: 'Meta brasileira do ODS 3.2 (Ipea)', url: 'https://www.ipea.gov.br/portal/categorias/45-todas-as-noticias/noticias/2364-brasil-reve-metas-globais-de-reducao-da-mortalidade-materna-e-na-infancia', meta: mortalidade.meta,
      aviso: 'A meta conta mortes até os 5 anos. Aqui estão só as do primeiro ano, então a distância real é igual ou maior. Em cidade pequena, poucos casos mudam muito o número.',
    },
    ...Object.entries(vacinacao.metas).map(([vacina, alvo]): Alvo => ({
      nome: `Vacina ${vacina}`, ...recente(vacinacao.locais[0].vacinas[vacina]), alvo, unidade: '%', prazo: 'Todo ano', norma: 'Ministério da Saúde', url: vacinacao.meta.url, meta: vacinacao.meta,
      aviso: 'A fonte parou de publicar esta série em 2022. Pode passar de 100% quando vacinam crianças de fora da conta.',
    })),
  ]
}

export const cumpriu = ({ valor, alvo, menor }: Alvo) => (menor ? valor <= alvo : valor >= alvo)
export const escrever = (v: number, { unidade }: Alvo) => (unidade === '%' ? `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : unidade === 'por mil' ? `${decimal(v)} por mil` : decimal(v))

export function distancia(a: Alvo) {
  if (cumpriu(a)) return 'Alcançou a meta.'
  const falta = Math.abs(a.alvo - a.valor)
  const n = falta.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
  const medida = a.unidade === '%' ? 'pontos percentuais' : a.unidade === 'por mil' ? 'mortes por mil' : falta <= 1 ? 'ponto' : 'pontos'
  return a.menor ? `Precisa baixar ${n} ${medida}.` : `${falta <= 1 ? 'Falta' : 'Faltam'} ${n} ${medida}.`
}
