import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { numero } from './dados.ts'
/** Aparência comum dos gráficos com eixos. As cores vêm do CSS e acompanham o tema claro ou escuro. */
export const CORES = ['var(--c1)', 'var(--c2)', 'var(--c3)']
export const GRADE = 'var(--grade)'
export const FAIXA = 'var(--faixa-rio)'
export const cursor = { fill: 'var(--suave)' }
export const eixo = { stroke: 'var(--eixo)', tick: { fill: 'var(--tinta-2)', fontSize: 13 }, tickLine: false }
export const margem = { top: 12, right: 12, bottom: 0, left: 0 }

export function Legenda({ itens }: { itens: [string, string][] }) {
  return <ul className="legenda">{itens.map(([nome, cor]) => <li key={nome} style={{ '--cor': cor } as React.CSSProperties}>{nome}</li>)}</ul>
}

type PropsSeries = {
  dados: Record<string, string | number | undefined>[]
  series: string[]
  descricao: string
  formato?: (v: number) => string
  barras?: boolean
  altura?: number
}

/** Gráfico por ano com uma ou mais séries, em linhas ou barras, já com legenda quando há mais de uma. */
export function PorAno({ dados, series, descricao, formato = numero, barras, altura = 260 }: PropsSeries) {
  const Grafico = barras ? BarChart : LineChart
  return (
    <>
      {series.length > 1 && <Legenda itens={series.map((s, i) => [s, CORES[i]])} />}
      <ResponsiveContainer width="100%" height={altura}>
        <Grafico data={dados} margin={margem} title={`${descricao}; use as setas para percorrer os anos`}>
          <CartesianGrid vertical={false} stroke={GRADE} />
          <XAxis dataKey="ano" {...eixo} minTickGap={16} />
          <YAxis {...eixo} axisLine={false} width={76} tickFormatter={formato} />
          <Tooltip formatter={(v) => formato(Number(v))} cursor={barras ? cursor : undefined} />
          {series.map((s, i) => barras
            ? <Bar key={s} dataKey={s} fill={CORES[i]} isAnimationActive={false} />
            : <Line key={s} dataKey={s} stroke={CORES[i]} strokeWidth={2} dot={false} isAnimationActive={false} />)}
        </Grafico>
      </ResponsiveContainer>
    </>
  )
}
