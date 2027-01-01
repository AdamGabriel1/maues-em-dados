import { CALENDARIO, DEFESOS, diaMes, doMes, noPeriodo, PLANTIO } from './calendario.ts'
import { data, mediaMensal, mesesCompletos, MESES_LONGOS, mudanca, numero, reais, series, situacao, metros, soma, ultimaMedicao, type Dados } from './dados.ts'

export type Bloco = { titulo: string; linhas: string[] }
export const SITE = 'https://adamgabriel1.github.io/maues-em-dados/'
export const DIAS_ATUAL = 15

/** As notícias do mês em frases prontas. Cada frase traz a data do dado, porque as fontes têm atrasos diferentes. */
export function boletim(d: Dados, hoje = new Date()): { titulo: string; blocos: Bloco[] } {
  const mes = hoje.getMonth()
  const rios = d.rio.estacoes.map((e) => {
    const u = ultimaMedicao(e)
    const onde = `Rio ${e.rio} em ${e.nome}`
    return hoje.getTime() - Date.parse(u.dia) <= DIAS_ATUAL * 864e5
      ? `${onde}: ${metros(u.cm)} em ${data(u.dia)}, ${situacao(u)}.`
      : `${onde}: sem leitura nova. A última é de ${data(u.dia)}.`
  })

  const [mesEmprego, vagas] = Object.entries(d.caged.meses).at(-1)!
  const saldo = vagas.admissoes - vagas.desligamentos
  const nomeDoMes = (anoMes: string) => `${MESES_LONGOS[Number(anoMes.slice(5)) - 1]} de ${anoMes.slice(0, 4)}`
  const emprego = `Em ${nomeDoMes(mesEmprego)}: ${numero(vagas.admissoes)} contratações e ${numero(vagas.desligamentos)} demissões com carteira. `
    + (saldo ? `${saldo > 0 ? 'Entraram' : 'Saíram'} ${numero(Math.abs(saldo))} pessoas a mais do que ${saldo > 0 ? 'saíram' : 'entraram'}.` : 'As duas ficaram iguais.')

  const ambiente: string[] = []
  const anoFocos = Number(d.queimadas.ate.slice(0, 4))
  const ate = mesesCompletos(d.queimadas.ate)
  const focos = (ano: number) => soma((d.queimadas.municipios[0].anos[ano] ?? []).slice(0, ate))
  if (ate) ambiente.push(`Queimadas: ${numero(focos(anoFocos))} focos de calor de janeiro a ${MESES_LONGOS[ate - 1]} de ${anoFocos}, contra ${numero(focos(anoFocos - 1))} no mesmo período de ${anoFocos - 1}.`)
  const chuvas = Object.entries(d.chuva.anos).flatMap(([a, meses]) => meses.flatMap((mm, i) => (mm === null ? [] : [{ a, i, mm }])))
  const chuva = chuvas.at(-1)
  // Um mês inteiro sem chuva não é normal em Maués: antes de virar notícia, é suspeita de defeito.
  if (chuva?.mm === 0) ambiente.push(`Chuva: o pluviômetro marcou 0 mm em ${MESES_LONGOS[chuva.i]} de ${chuva.a}, o que pode ser falha do aparelho.`)
  else if (chuva) ambiente.push(`Chuva: ${numero(Math.round(chuva.mm))} mm em ${MESES_LONGOS[chuva.i]} de ${chuva.a}. A média do mês é ${numero(Math.round(mediaMensal(Object.values(d.chuva.anos))[chuva.i]))} mm. Valor preliminar.`)

  // Fogo e chuva já têm bloco próprio.
  const mudou = series(d).filter((s) => !['focos_de_calor', 'chuva'].includes(s.id))
    .flatMap((s) => {
      const m = mudanca(s)
      return m?.variacao && Number(m.depois) >= hoje.getFullYear() - 1 ? [{ s, ...m, variacao: m.variacao }] : []
    })
    .sort((a, b) => Math.abs(b.variacao) - Math.abs(a.variacao))
    .slice(0, 3)
    .map(({ s, antes, depois, de, para }) => {
      const v = (n: number) => (s.unidade === 'reais' ? reais(n) : numero(n))
      return `${s.nome}: de ${v(de)} em ${antes} para ${v(para)}${s.unidade === 'reais' ? '' : ` ${s.unidade}`} em ${depois}.`
    })

  const roca = [['Plantar', doMes(PLANTIO, mes + 1)], ['Guaraná', doMes(CALENDARIO, mes + 1)]] as const
  const calendario = [
    ...roca.filter(([, itens]) => itens.length).map(([nome, itens]) => `${nome}: ${itens.join(', ')}.`),
    ...DEFESOS.filter((p) => noPeriodo(hoje, p)).map((p) => `Defeso, pesca proibida: ${p.peixes}, até ${diaMes(p.fim)}.`),
  ]

  return {
    titulo: `Boletim de ${MESES_LONGOS[mes]} de ${hoje.getFullYear()}`,
    blocos: [
      { titulo: 'Rios', linhas: rios },
      { titulo: 'Emprego', linhas: [emprego] },
      { titulo: 'Fogo e chuva', linhas: ambiente },
      { titulo: 'O que mais mudou de um ano para o outro', linhas: mudou },
      { titulo: `Em ${MESES_LONGOS[mes]}`, linhas: calendario },
    ].filter((b) => b.linhas.length),
  }
}

/** Asteriscos viram negrito no WhatsApp. */
export const paraWhatsApp = ({ titulo, blocos }: ReturnType<typeof boletim>) =>
  [`*Maués em Dados: ${titulo.toLowerCase()}*`, ...blocos.map((b) => `*${b.titulo}*\n${b.linhas.join('\n')}`), `Fontes e gráficos: ${SITE}`].join('\n\n')
