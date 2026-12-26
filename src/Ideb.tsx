import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { decimal, ETAPAS_IDEB, ultimoAno, type Dados, type EtapaIdeb } from './dados.ts'
import { Grafico } from './Grafico.tsx'
import { CORES, eixo, GRADE, Legenda, margem } from './graficos.tsx'

export default function Ideb({ ideb }: { ideb: Dados['ideb'] }) {
  const { meta, etapas } = ideb
  return (
    <div className="dupla">
      {(Object.entries(ETAPAS_IDEB) as [EtapaIdeb, string][]).map(([etapa, titulo]) => {
        const municipios = etapas[etapa]
        const maues = municipios[0]
        const anos = Object.keys(maues.redes['Pública'])
        const pontos = anos.map((ano) => ({ ano, ...Object.fromEntries(municipios.map((m) => [m.nome, m.redes['Pública']?.[ano]])) }))
        const redes = Object.keys(maues.redes)
        return (
          <Grafico
            key={etapa} titulo={`IDEB, ${titulo.toLowerCase()}`} meta={meta} arquivo={`maues-ideb-${etapa}`}
            nota={`Rede pública. Em ${ultimoAno(maues.redes['Pública'])}, Maués teve ${decimal(maues.redes['Pública'][ultimoAno(maues.redes['Pública'])])}. A tabela separa as redes de Maués.`}
            tabela={{
              colunas: ['Ano', ...redes.map((r) => `Maués, ${r.toLowerCase()}`), ...municipios.slice(1).map((m) => `${m.nome}, pública`)],
              linhas: anos.map((ano) => [
                ano,
                ...redes.map((r) => maues.redes[r][ano] ?? 'sem nota'),
                ...municipios.slice(1).map((m) => m.redes['Pública']?.[ano] ?? 'sem nota'),
              ]),
            }}
          >
            <Legenda itens={municipios.map((m, i) => [m.nome, CORES[i]])} />
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={pontos} margin={margem} title={`IDEB de ${titulo} por ano`}>
                <CartesianGrid vertical={false} stroke={GRADE} />
                <XAxis dataKey="ano" {...eixo} minTickGap={16} />
                <YAxis {...eixo} axisLine={false} width={40} domain={[0, 8]} tickFormatter={decimal} />
                <Tooltip formatter={(v) => decimal(Number(v))} />
                {municipios.map((m, i) => (
                  <Line key={m.codigo} dataKey={m.nome} stroke={CORES[i]} strokeWidth={i ? 1.5 : 3} dot={{ r: i ? 0 : 3 }} connectNulls isAnimationActive={false} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </Grafico>
        )
      })}
    </div>
  )
}
