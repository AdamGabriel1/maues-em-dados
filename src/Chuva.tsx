import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { mediaMensal, MESES, MESES_LONGOS, numero, soma, type Dados } from './dados.ts'
import { Grafico } from './Grafico.tsx'
import { CORES, eixo, Legenda, margem, GRADE, cursor } from './graficos.tsx'

const mm = (v: number) => `${numero(Math.round(v))} mm`

export default function Chuva({ chuva }: Dados) {
  const { meta, anos } = chuva
  const lista = Object.keys(anos).map(Number)
  const ultimo = lista.at(-1)!
  const inicio = lista[0]
  const mes = anos[ultimo].findLastIndex((v) => v !== null)
  const media = mediaMensal(lista.filter((a) => a < ultimo).map((a) => anos[a]))
  const chuvoso = media.indexOf(Math.max(...media))
  const seco = media.indexOf(Math.min(...media))
  const porMes = MESES.map((nome, i) => ({ nome, atual: anos[ultimo][i] ?? undefined, media: Math.round(media[i]) }))
  const porAno = lista.map((ano) => ({ ano, total: anos[ano].includes(null) ? undefined : Math.round(soma(anos[ano] as number[])) }))
  const totais = porAno.flatMap((p) => p.total ?? [])
  const mediaAnual = soma(totais) / totais.length
  const faltam = porAno.filter((p) => p.total === undefined && p.ano < ultimo).map((p) => p.ano)
  return (
    <>
      <h1>Chuva</h1>
      <p className="abertura">
        Em um ano comum caem cerca de {mm(mediaAnual)} de chuva na cidade de Maués. O mês mais chuvoso costuma ser {MESES_LONGOS[chuvoso]}{' '}
        ({mm(media[chuvoso])}) e o mais seco, {MESES_LONGOS[seco]} ({mm(media[seco])}).
      </p>
      <p>
        {mes >= 0 && <>Última medição completa: {MESES_LONGOS[mes]} de {ultimo}, com {mm(anos[ultimo][mes]!)}. A média do mês é {mm(media[mes])}. </>}
        Um milímetro é um litro de água por metro quadrado. As leituras chegam com meses de atraso: esta página não é previsão nem alerta.
      </p>
      <h2 className="so-leitor">Gráficos</h2>
      <Grafico
        titulo={`Mês a mês em ${ultimo}`} meta={meta} arquivo="maues-chuva-por-mes"
        tabela={{ colunas: ['Mês', `${ultimo} (mm)`, `Média ${inicio}-${ultimo - 1} (mm)`], linhas: porMes.map((p) => [p.nome, p.atual ?? 'sem dado', p.media]) }}
      >
        <Legenda itens={[[String(ultimo), CORES[2]], [`Média de ${inicio} a ${ultimo - 1}`, CORES[0]]]} />
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={porMes} margin={margem} barGap={2} title="Chuva por mês, em milímetros">
            <CartesianGrid vertical={false} stroke={GRADE} />
            <XAxis dataKey="nome" {...eixo} />
            <YAxis {...eixo} axisLine={false} width={52} tickFormatter={numero} />
            <Tooltip formatter={(v) => mm(Number(v))} cursor={cursor} />
            <Bar dataKey="atual" name={String(ultimo)} fill={CORES[2]} isAnimationActive={false} />
            <Bar dataKey="media" name="Média" fill={CORES[0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </Grafico>
      <Grafico
        titulo="Total de cada ano" meta={meta} arquivo="maues-chuva-por-ano"
        nota={<>A linha marca a média, {mm(mediaAnual)}.{faltam.length > 0 && ` Sem total por falta de medições: ${faltam.join(', ')}.`}</>}
        tabela={{ colunas: ['Ano', 'Chuva (mm)'], linhas: porAno.map((p) => [String(p.ano), p.total ?? 'incompleto']) }}
      >
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={porAno} margin={margem} title="Chuva por ano, em milímetros">
            <CartesianGrid vertical={false} stroke={GRADE} />
            <XAxis dataKey="ano" {...eixo} minTickGap={16} />
            <YAxis {...eixo} axisLine={false} width={52} tickFormatter={numero} />
            <Tooltip formatter={(v) => mm(Number(v))} cursor={cursor} />
            <Bar dataKey="total" name="Chuva" fill={CORES[2]} isAnimationActive={false} />
            <ReferenceLine y={mediaAnual} stroke="var(--tinta)" strokeDasharray="5 4" />
          </BarChart>
        </ResponsiveContainer>
      </Grafico>
    </>
  )
}
