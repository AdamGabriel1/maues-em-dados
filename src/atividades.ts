import { data, metros, numero, porcento, soma, type Dados, type Tabela } from './dados.ts'

export type Atividade = { titulo: string; tema: string; tabela: Tabela; perguntas: [string, string][] }

const umaCasa = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })

/** Exercícios com os números do site. As respostas são calculadas, então acompanham cada atualização dos dados. */
export function atividades({ serie, populacao, guarana, rio, saneamento }: Dados): Atividade[] {
  const escolas = serie.dados.at(-1)!
  const urbanas = escolas.escolas - escolas.rurais

  const censos = Object.entries(populacao.municipios[0].censos).sort().slice(-3)
  const [antes, depois] = censos.slice(-2)
  const cresceu = depois[1] - antes[1]

  const safras = guarana.anos.slice(-5)
  const melhor = safras.reduce((a, b) => (b.toneladas > a.toneladas ? b : a))
  const pior = safras.reduce((a, b) => (b.toneladas < a.toneladas ? b : a))
  const total = soma(safras.map((s) => s.toneladas))
  const ultima = safras.at(-1)!

  const regua = rio.estacoes.find((e) => e.nome === 'Parintins')!

  const casas = saneamento.municipios[0]
  const agua = { 'Rede geral': casas.agua.rede, 'Poço ou nascente': casas.agua.poco, 'Rio, igarapé ou lago': casas.agua.rio, 'Outra forma': casas.agua.outra }
  const semRede = casas.domicilios - casas.agua.rede

  return [
    {
      titulo: 'Escolas do campo e da cidade', tema: 'Matemática: subtração e porcentagem',
      tabela: { colunas: [`Escolas de Maués em ${escolas.ano}`, 'Quantidade'], linhas: [['Total', escolas.escolas], ['Na zona rural', escolas.rurais], ['Com internet', escolas.com_internet]] },
      perguntas: [
        ['Quantas escolas ficam na zona urbana?', `${numero(escolas.escolas)} − ${numero(escolas.rurais)} = ${numero(urbanas)} escolas.`],
        ['Que porcentagem das escolas fica na zona rural? Arredonde para o número inteiro mais próximo.', `${numero(escolas.rurais)} ÷ ${numero(escolas.escolas)} × 100 ≈ ${porcento(escolas.rurais, escolas.escolas)}%.`],
        ['Quantas escolas ainda não têm internet?', `${numero(escolas.escolas)} − ${numero(escolas.com_internet)} = ${numero(escolas.escolas - escolas.com_internet)} escolas.`],
      ],
    },
    {
      titulo: 'Quantos somos', tema: 'Matemática e Geografia: crescimento da população',
      tabela: { colunas: ['Censo', 'Moradores de Maués'], linhas: censos },
      perguntas: [
        [`Quantos moradores a mais ou a menos o censo de ${depois[0]} contou, em relação ao de ${antes[0]}?`, `${numero(depois[1])} − ${numero(antes[1])} = ${numero(cresceu)} moradores.`],
        ['Essa mudança é de quantos por cento?', `${numero(cresceu)} ÷ ${numero(antes[1])} × 100 ≈ ${umaCasa((100 * cresceu) / antes[1])}%.`],
        ['Que motivos podem fazer a população de um município mudar?', 'Resposta pessoal. Espera-se que a turma cite nascimentos, mortes e pessoas que chegam ou vão embora.'],
      ],
    },
    {
      titulo: 'A colheita do guaraná', tema: 'Matemática: média e gráfico de barras',
      tabela: { colunas: ['Ano', 'Toneladas colhidas em Maués'], linhas: safras.map((s) => [String(s.ano), s.toneladas]) },
      perguntas: [
        ['Em que ano se colheu mais? E menos?', `Mais em ${melhor.ano} (${numero(melhor.toneladas)} t) e menos em ${pior.ano} (${numero(pior.toneladas)} t).`],
        ['Qual foi a média de toneladas por ano?', `${numero(total)} ÷ ${safras.length} = ${umaCasa(total / safras.length)} toneladas.`],
        [`Em ${ultima.ano} foram colhidos ${numero(ultima.hectares)} hectares. Quantos quilos rendeu cada hectare, em média?`, `${numero(ultima.toneladas * 1000)} kg ÷ ${numero(ultima.hectares)} ha ≈ ${numero(Math.round((ultima.toneladas * 1000) / ultima.hectares))} kg por hectare.`],
        ['Desenhe um gráfico de barras com os dados da tabela.', 'Confira o título, os anos no eixo de baixo e uma escala que comece no zero.'],
      ],
    },
    {
      titulo: 'A cheia e a seca', tema: 'Geografia e Ciências: o ciclo do rio',
      tabela: { colunas: [`Rio ${regua.rio} em ${regua.nome}`, 'Nível', 'Dia'], linhas: [['Maior já medido', metros(regua.maior.cm), data(regua.maior.data)], ['Menor já medido', metros(regua.menor.cm), data(regua.menor.data)]] },
      perguntas: [
        ['Qual é a diferença, em metros, entre o maior e o menor nível?', `${metros(regua.maior.cm)} − (${metros(regua.menor.cm)}) = ${metros(regua.maior.cm - regua.menor.cm)}.`],
        ['O nível da régua pode ser um número negativo. O que isso quer dizer?', 'Que a água ficou abaixo do zero da régua. O zero é um ponto escolhido na instalação, não o fundo do rio.'],
        ['O que muda na vida da sua comunidade na cheia e na seca?', 'Resposta pessoal. Transporte, pesca, roça de várzea e chegada à escola são bons pontos para conversar.'],
      ],
    },
    {
      titulo: 'De onde vem a água', tema: 'Ciências e Matemática: saneamento',
      tabela: { colunas: ['Principal fonte de água em 2022', 'Domicílios'], linhas: Object.entries(agua) },
      perguntas: [
        ['Quantos domicílios há ao todo?', `${numero(casas.domicilios)} domicílios.`],
        ['Quantos não usam a rede geral como fonte principal? Que porcentagem do total é essa?', `${numero(semRede)} domicílios, cerca de ${porcento(semRede, casas.domicilios)}%.`],
        ['Que cuidados são necessários com a água de poço ou de rio antes de beber?', 'Filtrar e ferver, ou tratar com hipoclorito de sódio como orienta o agente de saúde.'],
      ],
    },
  ]
}
