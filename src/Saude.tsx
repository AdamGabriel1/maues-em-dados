import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { decimal, ultimoAno, type Dados } from './dados.ts'
import { Grafico } from './Grafico.tsx'
import { CORES, eixo, GRADE, Legenda, margem } from './graficos.tsx'

export default function Saude({ mortalidade, vacinacao }: Dados) {
  const maues = mortalidade.locais[0]
  const ano = ultimoAno(maues.anos)
  const anos = Object.keys(maues.anos)
  const taxas = anos.map((a) => ({ ano: a, ...Object.fromEntries(mortalidade.locais.map((l) => [l.nome, l.anos[a]])) }))
  // No gráfico, só o município e o estado; os vizinhos ficam na tabela.
  const noGrafico = mortalidade.locais.filter((l) => l.nome === 'Maués' || l.nome === 'Amazonas')

  const { locais, metas } = vacinacao
  const vacinas = Object.keys(metas)
  const anosVacina = Object.keys(locais[0].vacinas[vacinas[0]])
  const ultimoVacina = anosVacina.at(-1)!
  const abaixo = vacinas.filter((v) => locais[0].vacinas[v][ultimoVacina] < metas[v])

  return (
    <>
      <h1>Saúde</h1>
      <p className="abertura">
        Em {ano}, de cada mil bebês nascidos em Maués, {decimal(maues.anos[ano])} morreram antes de completar um ano.
      </p>

      <h2>Mortalidade infantil</h2>
      <Grafico
        titulo="Mortes antes de um ano, por mil nascidos vivos" meta={mortalidade.meta} arquivo="maues-mortalidade-infantil"
        nota="Com cerca de 1.500 nascimentos por ano, poucas mortes a mais mudam muito a taxa: olhe a tendência, não um ano só. O ano mais recente pode ser revisado, e o Amazonas sai depois."
        tabela={{
          colunas: ['Ano', ...mortalidade.locais.map((l) => l.nome)],
          linhas: anos.map((a) => [a, ...mortalidade.locais.map((l) => l.anos[a] ?? 'não publicado')]),
        }}
      >
        <Legenda itens={noGrafico.map((l, i) => [l.nome, CORES[i]])} />
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={taxas} margin={margem} title="Mortalidade infantil por ano; use as setas para percorrer os anos">
            <CartesianGrid vertical={false} stroke={GRADE} />
            <XAxis dataKey="ano" {...eixo} minTickGap={16} />
            <YAxis {...eixo} axisLine={false} width={40} />
            <Tooltip formatter={(v) => decimal(Number(v))} />
            {noGrafico.map((l, i) => <Line key={l.nome} dataKey={l.nome} stroke={CORES[i]} strokeWidth={2} dot={false} isAnimationActive={false} />)}
          </LineChart>
        </ResponsiveContainer>
      </Grafico>

      <h2>Vacinação de crianças, até {ultimoVacina}</h2>
      <p>
        Esta série do DataSUS acabou em {ultimoVacina} e <strong>não mostra a situação de hoje</strong>. Os anos seguintes estão só nos
        painéis do Ministério da Saúde, que não permitem coleta automática. Em {ultimoVacina},{' '}
        {abaixo.length === 0 ? 'Maués alcançou a meta nas quatro vacinas.' : `Maués ficou abaixo da meta em ${abaixo.length} de ${vacinas.length} vacinas.`}
      </p>
      <p>Para vacinar ou conferir a caderneta, procure a unidade de saúde.</p>
      <div className="dupla">
        {vacinas.map((v) => (
          <Grafico
            key={v} titulo={`${v}: cobertura em %`} meta={vacinacao.meta}
            arquivo={`maues-vacina-${v.split(' ')[0].toLowerCase()}`}
            nota={`A linha tracejada é a meta de ${metas[v]}%. Pode passar de 100% porque o número de crianças é estimado.`}
            tabela={{
              colunas: ['Ano', ...locais.map((l) => `${l.nome} (%)`)],
              linhas: anosVacina.map((a) => [a, ...locais.map((l) => l.vacinas[v][a])]),
            }}
          >
            <Legenda itens={locais.map((l, i) => [l.nome, CORES[i]])} />
            <ResponsiveContainer width="100%" height={220}>
              <LineChart
                data={anosVacina.map((a) => ({ ano: a, ...Object.fromEntries(locais.map((l) => [l.nome, l.vacinas[v][a]])) }))}
                margin={margem} title={`Cobertura de ${v} por ano`}
              >
                <CartesianGrid vertical={false} stroke={GRADE} />
                <XAxis dataKey="ano" {...eixo} minTickGap={16} />
                <YAxis {...eixo} axisLine={false} width={48} domain={[0, (max: number) => Math.ceil(Math.max(max, 100) / 20) * 20]} tickFormatter={(x) => `${x}%`} />
                <Tooltip formatter={(x) => `${decimal(Number(x))}%`} />
                <ReferenceLine y={metas[v]} stroke="var(--tinta)" strokeDasharray="5 4" />
                {locais.map((l, i) => <Line key={l.nome} dataKey={l.nome} stroke={CORES[i]} strokeWidth={i ? 1.5 : 3} dot={false} isAnimationActive={false} />)}
              </LineChart>
            </ResponsiveContainer>
          </Grafico>
        ))}
      </div>
    </>
  )
}
