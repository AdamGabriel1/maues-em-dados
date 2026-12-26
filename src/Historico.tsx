import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Dados } from './dados.ts'
import { numero, porcento } from './dados.ts'
import { Grafico } from './Grafico.tsx'
import { CORES, eixo, margem, GRADE, cursor } from './graficos.tsx'

const COR = CORES[0]

export default function Historico({ serie }: { serie: Dados['serie'] }) {
  const { meta, dados } = serie
  const pontos = dados.map((d) => ({ ...d, internet: porcento(d.com_internet, d.escolas) }))
  // Limites em milhares redondos, para os dados novos nunca saírem do gráfico.
  const matriculas = dados.map((d) => d.matriculas)
  const piso = Math.floor(Math.min(...matriculas) / 2000) * 2000
  const teto = Math.ceil(Math.max(...matriculas) / 2000) * 2000
  const marcas = Array.from({ length: (teto - piso) / 2000 + 1 }, (_, i) => piso + i * 2000)
  return (
    <div className="dupla">
      <Grafico
        titulo="Matrículas por ano"
        meta={meta}
        arquivo="maues-matriculas-por-ano"
        nota="O eixo vertical não começa no zero, para mostrar as variações. Uma pessoa pode ter mais de uma matrícula."
        tabela={{
          colunas: ['Ano', 'Matrículas', 'Escolas ativas', 'Escolas rurais'],
          linhas: dados.map((d) => [String(d.ano), d.matriculas, d.escolas, d.rurais]),
        }}
      >
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={pontos} margin={margem} title="Matrículas por ano; use as setas para percorrer os anos">
            <CartesianGrid vertical={false} stroke={GRADE} />
            <XAxis dataKey="ano" {...eixo} minTickGap={24} />
            <YAxis {...eixo} axisLine={false} width={58} domain={[piso, teto]} ticks={marcas} tickFormatter={numero} />
            <Tooltip formatter={(v) => numero(Number(v))} />
            <Line dataKey="matriculas" name="Matrículas" stroke={COR} strokeWidth={2} dot={false} activeDot={{ r: 5 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </Grafico>
      <Grafico
        titulo="Escolas com internet, em % das ativas"
        meta={meta}
        arquivo="maues-escolas-com-internet"
        nota="O salto de 2024 para 2025 (de 84 para 156 escolas) está nos dados do INEP, mas não encontramos explicação oficial. Leia com cautela."
        tabela={{
          colunas: ['Ano', 'Com internet', 'Escolas ativas', '% com internet'],
          linhas: pontos.map((d) => [String(d.ano), d.com_internet, d.escolas, d.internet]),
        }}
      >
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={pontos} margin={margem} title="Porcentagem de escolas com internet por ano; use as setas para percorrer os anos">
            <CartesianGrid vertical={false} stroke={GRADE} />
            <XAxis dataKey="ano" {...eixo} minTickGap={24} />
            <YAxis {...eixo} axisLine={false} width={48} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
            <Tooltip formatter={(v) => `${v}%`} cursor={cursor} />
            <Bar dataKey="internet" name="Com internet" fill={COR} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </Grafico>
    </div>
  )
}
