import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { data, mesesCompletos, numero, soma, type Dados } from './dados.ts'
import { Grafico } from './Grafico.tsx'
import { CORES, eixo, Legenda, margem } from './graficos.tsx'

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

export default function Queimadas({ queimadas }: Dados) {
  const { meta, ate, municipios } = queimadas
  const maues = municipios[0]
  const ano = Number(ate.slice(0, 4))
  const completos = mesesCompletos(ate)
  const ateMes = new Date(Date.UTC(ano, completos - 1)).toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' })
  const periodo = completos === 12 ? 'no ano' : completos === 1 ? 'em janeiro' : `de janeiro a ${ateMes}`
  const noPeriodo = (meses: number[]) => soma(meses.slice(0, completos))
  const anteriores = Object.keys(maues.anos).filter((a) => Number(a) < ano)
  const media = Math.round(soma(anteriores.slice(-10).map((a) => noPeriodo(maues.anos[a]))) / Math.min(10, anteriores.length))
  const porAno = Object.entries(maues.anos).map(([a, m]) => ({ ano: Number(a), focos: soma(m) }))
  const porMes = MESES.map((mes, i) => ({
    mes,
    media: Math.round(soma(anteriores.map((a) => maues.anos[a][i])) / anteriores.length),
    atual: i < completos ? maues.anos[ano][i] : undefined,
  }))
  return (
    <>
      <h1>Queimadas</h1>
      <p className="abertura">
        {completos ? `Em Maués, o satélite de referência registrou ${numero(noPeriodo(maues.anos[ano]))} focos de calor ${periodo} de ${ano}. A média do mesmo período nos dez anos anteriores é ${numero(media)}.`
          : `O ano de ${ano} ainda não tem um mês completo de registros.`}
      </p>
      <p>
        Um foco é um ponto de calor visto do espaço. Não é o número de incêndios nem a área queimada. Em caso de fogo, ligue para os
        Bombeiros (193). Último registro nos arquivos: {data(ate)}.
      </p>
      <Grafico
        titulo="Focos em Maués por ano" meta={meta} arquivo="maues-focos-por-ano"
        nota={completos < 12 ? `${ano} está incompleto.` : undefined}
        tabela={{ colunas: ['Ano', 'Focos'], linhas: porAno.map((p) => [String(p.ano), p.focos]) }}
      >
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={porAno} margin={margem} title="Focos de calor por ano">
            <CartesianGrid vertical={false} stroke="#dbe2dd" />
            <XAxis dataKey="ano" {...eixo} minTickGap={16} />
            <YAxis {...eixo} axisLine={false} width={52} tickFormatter={numero} />
            <Tooltip formatter={(v) => numero(Number(v))} cursor={{ fill: '#e9efeb' }} />
            <Bar dataKey="focos" name="Focos" fill={CORES[1]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </Grafico>
      <Grafico
        titulo={`Mês a mês em ${ano}`} meta={meta} arquivo="maues-focos-por-mes"
        tabela={{ colunas: ['Mês', `Média ${anteriores[0]}-${anteriores.at(-1)}`, String(ano)], linhas: porMes.map((p) => [p.mes, p.media, p.atual ?? '']) }}
      >
        <Legenda itens={[[String(ano), CORES[1]], [`Média de ${anteriores[0]} a ${anteriores.at(-1)}`, CORES[0]]]} />
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={porMes} margin={margem} barGap={2} title="Focos de calor por mês">
            <CartesianGrid vertical={false} stroke="#dbe2dd" />
            <XAxis dataKey="mes" {...eixo} />
            <YAxis {...eixo} axisLine={false} width={52} tickFormatter={numero} />
            <Tooltip formatter={(v) => numero(Number(v))} cursor={{ fill: '#e9efeb' }} />
            <Bar dataKey="atual" name={String(ano)} fill={CORES[1]} isAnimationActive={false} />
            <Bar dataKey="media" name="Média" fill={CORES[0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </Grafico>
      <section className="grafico" aria-labelledby="vizinhos">
        <h3 id="vizinhos">Maués e os vizinhos, {periodo}</h3>
        <div className="rolagem" tabIndex={0} role="region" aria-label="Tabela: focos por município">
          <table>
            <thead><tr><th scope="col">Município</th><th scope="col">{ano - 1}</th><th scope="col">{ano}</th></tr></thead>
            <tbody>
              {municipios.map((m) => (
                <tr key={m.codigo}><th scope="row">{m.nome}</th><td>{numero(noPeriodo(m.anos[ano - 1]))}</td><td>{numero(noPeriodo(m.anos[ano]))}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="nota">Os municípios têm áreas diferentes: compare cada um com ele mesmo.</p>
      </section>
    </>
  )
}
