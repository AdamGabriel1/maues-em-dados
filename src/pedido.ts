import { data, milhoes, numero, reais, type Dados } from './dados.ts'
import { anosDe, repassesDoAno, todasAsCompras } from './dinheiro.ts'

export const FALABR = 'https://falabr.cgu.gov.br/web/AM/Mau%C3%A9s/manifestacao/selecionarsubtipoformulario?tipo=8'

export const ASSUNTOS = {
  compra: 'Uma compra da prefeitura',
  repasses: 'Dinheiro que veio de Brasília',
  escolas: 'Internet nas escolas',
  saude: 'Atendimento nos postos de saúde',
  saneamento: 'Água e esgoto',
}
export type Assunto = keyof typeof ASSUNTOS

/** O fato, com fonte, e as perguntas. Sem número no site, sem pedido: nada é inventado. */
function partes(assunto: Assunto, d: Dados, id: string): [string, string[]] {
  if (assunto === 'compra') {
    const lista = todasAsCompras(d.compras)
    const c = lista.find((x) => x.id === id) ?? lista.toSorted((a, b) => (b.homologado ?? 0) - (a.homologado ?? 0))[0]
    return [`O Portal Nacional de Contratações Públicas (PNCP) mostra o processo ${c.id} (${c.modalidade}), publicado em ${data(c.data)}, com o objeto "${c.objeto}"${c.homologado ? ` e valor vencedor de ${reais(c.homologado)}` : ''}.`, [
      'Quais contratos ou atas resultaram desse processo, com o nome do fornecedor, o valor e a vigência?',
      'Quanto já foi empenhado, liquidado e pago até hoje, com as datas?',
      'O que já foi entregue ou executado, em que quantidade e em que lugar?',
      'Quem é o servidor responsável por fiscalizar o contrato?',
    ]]
  }
  if (assunto === 'repasses') {
    const ano = anosDe(Object.keys(d.repasses.meses))[0]
    const { itens, total } = repassesDoAno(d.repasses, ano)
    return [`O Portal da Transparência do governo federal mostra repasses de ${reais(total)} a órgãos municipais de Maués em ${ano}, sendo ${itens.slice(0, 3).map((i) => `${reais(i.valor)} de ${i.nome}`).join(', ')}.`, [
      'Quanto foi gasto com cada um desses repasses, por tipo de despesa?', 'Qual o saldo atual das contas que recebem esse dinheiro?',
      'Quais emendas parlamentares foram recebidas no período e em que foram usadas?',
    ]]
  }
  if (assunto === 'escolas') {
    const escolas = d.escolas.dados.filter((e) => e.rede === 'Municipal')
    return [`O Censo Escolar de ${d.escolas.meta.ano_referencia} mostra ${numero(escolas.filter((e) => !e.infra.internet).length)} de ${numero(escolas.length)} escolas municipais sem internet.`, [
      'Quais escolas municipais têm hoje internet funcionando para os alunos?', 'Existe plano para as que não têm, com datas e valores?', 'Quanto foi gasto com internet nas escolas nos últimos 12 meses?',
    ]]
  }
  if (assunto === 'saude') {
    const n = d.saude_rede.unidades.filter((u) => /^(Posto|Centro) de saúde/.test(u.tipo)).length
    return [`O Cadastro Nacional de Estabelecimentos de Saúde (CNES) mostra ${n} postos e centros de saúde em Maués.`, [
      'Quais os dias e horários de atendimento de cada unidade?', 'Quais profissionais atendem em cada uma, e em que dias?', 'Quantos atendimentos cada unidade fez em cada um dos últimos 12 meses?',
    ]]
  }
  const casas = d.saneamento.municipios[0]
  const contas = d.orcamento.municipios[0].anos.at(-1)!
  return [`O Censo ${d.saneamento.meta.ano_referencia} mostra ${numero(casas.agua.rede)} de ${numero(casas.domicilios)} casas de Maués com água da rede e ${numero(casas.esgoto.rede)} com esgoto na rede. A despesa da prefeitura em ${contas.ano} foi de ${milhoes(contas.despesa)}.`, [
    'Quais obras de água e esgoto estão em andamento, com valor, prazo e local?', 'Quais bairros e comunidades serão atendidos, e quando?', 'Quais foram os resultados dos exames de qualidade da água nos últimos 12 meses?',
  ]]
}

export function pedido(assunto: Assunto, dados: Dados, id = '') {
  const [fato, perguntas] = partes(assunto, dados, id)
  return `Com base na Lei de Acesso à Informação (Lei 12.527/2011), peço as informações abaixo.

${fato}

${perguntas.map((p, i) => `${i + 1}. ${p}`).join('\n')}

Peço que os dados venham, se possível, em planilha ou outro formato aberto. Se alguma informação não existir ou não puder ser entregue, peço que isso seja dito, com o motivo.`
}
