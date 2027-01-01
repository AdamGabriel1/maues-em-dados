import { DEFESOS } from './calendario.ts'
import { data } from './dados.ts'

export type Prazo = { titulo: string; inicio?: string; fim: string; texto: string; fonte: string; url: string }

const DIA = 864e5
export const somarDias = (iso: string, dias: number) => new Date(Date.parse(iso) + dias * DIA).toISOString().slice(0, 10)
export const diasAte = (iso: string, hoje: string) => Math.round((Date.parse(iso) - Date.parse(hoje)) / DIA)

/** Mesmo dia, tantos meses depois; 31 vira o último dia quando o mês é mais curto. */
export function somarMeses(iso: string, meses: number) {
  const [a, m, d] = iso.split('-').map(Number)
  const ultimo = new Date(Date.UTC(a, m - 1 + meses + 1, 0)).getUTCDate()
  return new Date(Date.UTC(a, m - 1 + meses, Math.min(d, ultimo))).toISOString().slice(0, 10)
}

/** Calendário da rede estadual para 2027. Atualização manual, uma vez por ano, em dezembro. */
const MATRICULAS = 'https://prodam.am.gov.br/noticias/governo-do-amazonas-e-prefeitura-de-manaus-divulgam-calendario-de-matriculas-2027/'
const rede = { fonte: 'Seduc-AM e Prodam', url: MATRICULAS }
const MATRICULA: Prazo[] = [
  { titulo: 'Confirmar a nova escola (rede estadual)', inicio: '2027-01-07', fim: '2027-01-08', texto: 'Só para estudantes que a rede estadual mudou de escola. A família confirma na escola nova.', ...rede },
  { titulo: 'Matrícula de novos alunos com deficiência (rede estadual)', inicio: '2027-01-11', fim: '2027-01-12', texto: 'Pelo site matriculas.am.gov.br ou em uma escola estadual.', ...rede },
  { titulo: 'Matrícula de novos alunos (rede estadual)', inicio: '2027-01-15', fim: '2027-01-19', texto: 'Pelo site matriculas.am.gov.br ou em uma escola estadual. As escolas da prefeitura de Maués têm calendário próprio: pergunte na escola.', ...rede },
]

/** Primeiro domingo de outubro dos anos pares. */
export function eleicao(ano: number) {
  const dia = new Date(Date.UTC(ano, 9, 1)).getUTCDay()
  return `${ano}-10-${String(1 + ((7 - dia) % 7)).padStart(2, '0')}`
}

/** Os prazos que ainda não venceram, do mais próximo para o mais distante. */
export function prazos(hoje: string): Prazo[] {
  const ano = Number(hoje.slice(0, 4))
  const defesos = DEFESOS.flatMap(({ peixes, inicio }) => [ano - 1, ano, ano + 1].map((a): Prazo => {
    const comeco = `${a}-${inicio}`
    return {
      titulo: `Pedir o seguro-defeso: ${peixes}`, inicio: somarDias(comeco, -30), fim: somarDias(comeco, 90),
      texto: `O defeso começa em ${data(comeco)}. O pedido vai de 30 dias antes a 90 dias depois, pelo Portal Emprega Brasil ou pelo aplicativo Carteira de Trabalho Digital. A colônia de pescadores pode ajudar.`,
      fonte: 'Ministério do Trabalho e Emprego', url: 'https://www.gov.br/trabalho-e-emprego/pt-br/noticias-e-conteudo/2026/outubro/pescadores-tem-prazo-ampliado-para-solicitar-o-seguro-defeso',
    }
  }).filter((p) => p.fim >= hoje).slice(0, 1))
  const eleitoral = Array.from({ length: 5 }, (_, i) => ano + i).filter((a) => a % 2 === 0).map((a): Prazo => ({
    // A lei fecha o cadastro nos 150 dias anteriores à eleição.
    titulo: `Tirar, transferir ou regularizar o título para votar em ${a}`, fim: somarDias(eleicao(a), -151),
    texto: `Primeiro turno em ${data(eleicao(a))}. Confirme a data com o cartório eleitoral quando o ano chegar.`,
    fonte: 'Lei 9.504/1997, art. 91', url: 'https://www.planalto.gov.br/ccivil_03/leis/l9504.htm',
  })).filter((p) => p.fim >= hoje).slice(0, 1)
  return [...MATRICULA.filter((p) => p.fim >= hoje), ...defesos, ...eleitoral].sort((a, b) => a.fim.localeCompare(b.fim))
}

/** Prazo da família no CadÚnico, a partir do dia da última atualização. */
export const cadunico = (ultima: string): Prazo => ({
  titulo: 'Atualizar o Cadastro Único da família', fim: somarMeses(ultima, 24),
  texto: 'O prazo máximo é de 24 meses. Se mudou de casa, de renda ou de pessoas na família, atualize antes. É no CRAS, de graça.',
  fonte: 'Lei 15.077/2024', url: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2024/lei/l15077.htm',
})

/** Arquivo de calendário (RFC 5545): um evento no último dia de cada prazo, com lembretes 7 dias e 1 dia antes. */
export function paraIcs(lista: Prazo[], agora = new Date()) {
  const texto = (t: string) => t.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n')
  // A norma limita a linha a 75 bytes; 36 caracteres cabem mesmo se todos tiverem acento.
  const dobrar = (l: string) => l.match(/.{1,36}/gu)!.join('\r\n ')
  const dia = (iso: string) => iso.replaceAll('-', '')
  const lembrete = (t: string) => ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Prazo chegando', `TRIGGER:${t}`, 'END:VALARM']
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Maues em Dados//Prazos//PT-BR', ...lista.flatMap((p) => [
    'BEGIN:VEVENT', `UID:${dia(p.fim)}-${encodeURIComponent(p.titulo).replace(/\W/g, '').slice(0, 40)}@maues-em-dados`,
    `DTSTAMP:${agora.toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART;VALUE=DATE:${dia(p.fim)}`, `DTEND;VALUE=DATE:${dia(somarDias(p.fim, 1))}`,
    `SUMMARY:${texto(`Último dia: ${p.titulo}`)}`, `DESCRIPTION:${texto(`${p.texto} Fonte: ${p.fonte}.`)}`, ...lembrete('-P7D'), ...lembrete('-P1D'), 'END:VEVENT',
  ]), 'END:VCALENDAR'].map(dobrar).join('\r\n') + '\r\n'
}
