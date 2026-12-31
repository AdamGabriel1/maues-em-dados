export const EMBRAPA_GUARANA = 'https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/668643/1/InstTec142001.pdf'
export const EMBRAPA_CULTURAS = 'https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/676210/1/CalendarioAgricola.pdf'
export const MPA_DEFESOS = 'https://www.gov.br/mpa/pt-br/assuntos/pesca/periodo-de-defeso-1/acesse-aqui-a-planilha-com-todos-os-defesos-vigentes'

export type Meses = [string, number[]][]

/** Meses de 1 a 12, da tabela 2 da Instrução Técnica 14 (Embrapa Amazônia Ocidental, 2001). */
export const CALENDARIO: Meses = [
  ['Encomendar mudas', [1, 2, 3]],
  ['Escolher a área', [6, 7, 8, 9]],
  ['Abrir e adubar as covas', [11, 12]],
  ['Plantar', [12, 1, 2, 3, 4]],
  ['Podar', [1]],
  ['Roçar e adubar as plantas adultas', [1, 3, 4, 5, 6]],
  ['Controlar o tripes', [5, 6, 7, 8]],
  ['Colher e beneficiar', [10, 11, 12]],
]

/** Do Calendário Agrícola e Florestal para o Estado do Amazonas (Embrapa Amazônia Ocidental, 2005). */
export const PLANTIO: Meses = [
  ['Arroz', [10, 11]],
  ['Banana na várzea', [8, 9, 10]],
  ['Banana na terra firme', [2, 3, 4]],
  ['Cupuaçu', [1, 2, 3]],
  ['Feijão na várzea', [7, 8]],
  ['Laranja', [1, 2, 3]],
  ['Mandioca na várzea', [8, 9]],
  ['Mandioca na terra firme', [11, 12]],
  ['Maracujá', [11, 12, 1, 2, 3]],
  ['Milho na várzea', [9, 10]],
  ['Milho na terra firme', [10, 11, 12]],
]
export const COLHEITA: Meses = [
  ['Arroz', [2, 3]],
  ['Feijão na várzea', [9, 10]],
  ['Milho na várzea', [1, 2]],
  ['Milho na terra firme', [1, 2, 3]],
]

/** Início e fim em mês-dia. Da tabela de defesos do Ministério da Pesca: IN MMA 35/2005 e Portaria Ibama 48/2007. */
export const DEFESOS = [
  { peixes: 'tambaqui', inicio: '10-01', fim: '03-31' },
  { peixes: 'pirapitinga, mapará, sardinha, pacu, aruanã e matrinxã', inicio: '11-15', fim: '03-15' },
]

/** O período pode atravessar a virada do ano. */
export function noPeriodo(hoje: Date, { inicio, fim }: { inicio: string; fim: string }) {
  const dia = `${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`
  return inicio <= fim ? inicio <= dia && dia <= fim : dia >= inicio || dia <= fim
}

/** Meses, de 1 a 12, tocados pelo período. */
export function mesesDoPeriodo({ inicio, fim }: { inicio: string; fim: string }) {
  const [a, b] = [inicio, fim].map((d) => Number(d.slice(0, 2)))
  return Array.from({ length: ((b - a + 12) % 12) + 1 }, (_, i) => ((a - 1 + i) % 12) + 1)
}

export const doMes = (lista: Meses, mes: number) => lista.filter(([, meses]) => meses.includes(mes)).map(([nome]) => nome.toLowerCase())
export const diaMes = (mesDia: string) => mesDia.split('-').reverse().map(Number).join('/')
