import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { numero, porcento, soma, ultimoAno, type Dados } from './dados.ts'
import { Grafico } from './Grafico.tsx'
import { CORES, eixo, Legenda, margem } from './graficos.tsx'

export default function Populacao({ populacao }: Dados) {
  const { meta, municipios, idades } = populacao
  const maues = municipios[0]
  const ano = ultimoAno(maues.estimativas)
  const anos = [...new Set([...Object.keys(maues.censos), ...Object.keys(maues.estimativas)])].sort()
  const pontos = anos.map((a) => ({ ano: Number(a), censo: maues.censos[a], estimativa: maues.estimativas[a] }))
  const total = soma(idades.map((i) => i.homens + i.mulheres))
  const jovens = soma(idades.slice(0, 3).map((i) => i.homens + i.mulheres))
  const piramide = idades.toReversed().map((i) => ({ faixa: i.faixa.replace(' anos', ''), homens: -i.homens, mulheres: i.mulheres }))
  return (
    <>
      <h1>População</h1>
      <p className="abertura">
        O IBGE estima {numero(maues.estimativas[ano])} moradores em Maués em {ano}. No Censo de 2022 eram {numero(maues.censos[2022])},
        e {porcento(jovens, total)}% tinham menos de 15 anos.
      </p>
      <Grafico
        titulo="Moradores de Maués" meta={meta} arquivo="maues-populacao"
        nota="O censo conta as pessoas; a estimativa é uma projeção. O Censo de 2022 encontrou menos gente do que as estimativas previam, e elas foram refeitas depois."
        tabela={{ colunas: ['Ano', 'Censo', 'Estimativa'], linhas: pontos.map((p) => [String(p.ano), p.censo ?? '', p.estimativa ?? '']) }}
      >
        <Legenda itens={[['Censo', CORES[1]], ['Estimativa', CORES[0]]]} />
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={pontos} margin={margem} title="População por ano; use as setas para percorrer os anos">
            <CartesianGrid vertical={false} stroke="#dbe2dd" />
            <XAxis dataKey="ano" type="number" domain={['dataMin', 'dataMax']} ticks={[1970, 1980, 1991, 2000, 2010, 2022]} {...eixo} />
            <YAxis {...eixo} axisLine={false} width={58} tickFormatter={numero} />
            <Tooltip formatter={(v) => numero(Number(v))} />
            <Line dataKey="estimativa" name="Estimativa" stroke={CORES[0]} strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line dataKey="censo" name="Censo" stroke={CORES[1]} strokeWidth={0} dot={{ r: 5, fill: CORES[1], strokeWidth: 0 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </Grafico>
      <div className="dupla">
        <Grafico
          titulo="Idade e sexo em 2022" meta={meta} arquivo="maues-idade-e-sexo"
          tabela={{ colunas: ['Idade', 'Homens', 'Mulheres'], linhas: idades.map((i) => [i.faixa, i.homens, i.mulheres]) }}
        >
          <Legenda itens={[['Homens', CORES[0]], ['Mulheres', CORES[1]]]} />
          <ResponsiveContainer width="100%" height={460}>
            <BarChart data={piramide} layout="vertical" stackOffset="sign" margin={margem} barCategoryGap={2} title="População por idade e sexo">
              <XAxis type="number" {...eixo} tickFormatter={(v) => numero(Math.abs(v))} />
              <YAxis type="category" dataKey="faixa" {...eixo} axisLine={false} width={84} interval={0} />
              <Tooltip formatter={(v) => numero(Math.abs(Number(v)))} cursor={{ fill: '#e9efeb' }} />
              <Bar dataKey="homens" name="Homens" stackId="a" fill={CORES[0]} isAnimationActive={false} />
              <Bar dataKey="mulheres" name="Mulheres" stackId="a" fill={CORES[1]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </Grafico>
        <section className="grafico" aria-labelledby="comparacao">
          <h3 id="comparacao">Maués e os vizinhos maiores</h3>
          <div className="rolagem" tabIndex={0} role="region" aria-label="Tabela: comparação de população">
            <table>
              <thead><tr><th scope="col">Município</th><th scope="col">2010</th><th scope="col">2022</th><th scope="col">Mudança</th></tr></thead>
              <tbody>
                {municipios.map((m) => (
                  <tr key={m.codigo}>
                    <th scope="row">{m.nome}</th><td>{numero(m.censos[2010])}</td><td>{numero(m.censos[2022])}</td>
                    <td>{((100 * m.censos[2022]) / m.censos[2010] - 100).toLocaleString('pt-BR', { maximumFractionDigits: 1, signDisplay: 'exceptZero' })}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="nota">Os dois números são de censos, por isso dá para comparar.</p>
        </section>
      </div>
    </>
  )
}
