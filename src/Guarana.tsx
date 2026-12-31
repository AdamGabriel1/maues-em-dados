import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CALENDARIO, EMBRAPA_GUARANA } from './calendario.ts'
import { MESES_LONGOS, numero, porcento, type Dados } from './dados.ts'
import { Grafico } from './Grafico.tsx'
import { TabelaMeses } from './TabelaMeses.tsx'
import { CORES, eixo, Legenda, margem, GRADE } from './graficos.tsx'

export default function Guarana({ guarana }: Dados) {
  const { meta, anos } = guarana
  const ultimo = anos.at(-1)!
  const agora = new Date().getMonth()
  const tarefas = CALENDARIO.filter(([, meses]) => meses.includes(agora + 1)).map(([nome]) => nome.toLowerCase())
  return (
    <>
      <h1>Guaraná</h1>
      <p className="abertura">
        Em {ultimo.ano}, Maués colheu {numero(ultimo.toneladas)} toneladas de guaraná, {porcento(ultimo.toneladas, ultimo.amazonas)}% da
        produção do Amazonas.
      </p>
      <p>
        Foram {numero(ultimo.hectares)} hectares colhidos, cerca de {numero(Math.round((1000 * ultimo.toneladas) / ultimo.hectares))} kg
        por hectare.
      </p>
      <section className="grafico" aria-labelledby="calendario">
        <h2 id="calendario">Calendário do cultivo</h2>
        <p>{tarefas.length ? `Em ${MESES_LONGOS[agora]}: ${tarefas.join(', ')}.` : `Nenhuma etapa marcada para ${MESES_LONGOS[agora]}.`}</p>
        <TabelaMeses titulo="calendário do cultivo" linhas={CALENDARIO} />
        <p className="nota">
          O calendário vale para o Amazonas e varia com a chuva de cada ano. Outra publicação da Embrapa recomenda plantar só até março.
          Para doses e produtos, procure um técnico agrícola.
        </p>
        <p className="fonte">Fonte: <a href={EMBRAPA_GUARANA}>Embrapa Amazônia Ocidental, Instrução Técnica 14</a>, 2001.</p>
      </section>
      <Grafico
        titulo="Produção por ano, em toneladas" meta={meta} arquivo="maues-guarana-producao"
        nota="São estimativas do IBGE. Saltos bruscos, como o do início dos anos 1990, podem refletir mudança no levantamento."
        tabela={{ colunas: ['Ano', 'Maués (t)', 'Amazonas (t)', 'Área colhida em Maués (ha)'], linhas: anos.map((a) => [String(a.ano), a.toneladas, a.amazonas, a.hectares]) }}
      >
        <Legenda itens={[['Maués', CORES[1]], ['Amazonas', CORES[0]]]} />
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={anos} margin={margem} title="Produção de guaraná por ano">
            <CartesianGrid vertical={false} stroke={GRADE} />
            <XAxis dataKey="ano" {...eixo} minTickGap={16} />
            <YAxis {...eixo} axisLine={false} width={52} tickFormatter={numero} />
            <Tooltip formatter={(v) => `${numero(Number(v))} t`} />
            <Line dataKey="toneladas" name="Maués" stroke={CORES[1]} strokeWidth={2.5} dot={false} isAnimationActive={false} />
            <Line dataKey="amazonas" name="Amazonas" stroke={CORES[0]} strokeWidth={2.5} dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </Grafico>
      <h2>Festa do Guaraná</h2>
      <p>Acontece em Maués no fim de novembro, na época da colheita. A 44ª edição foi de 26 a 28 de novembro de 2026.</p>
      <p className="fonte">Fonte: <a href="https://fatoamazonico.com.br/maues-apresenta-candidatas-a-rainha-do-guarana-2026-festa-tera-shows-gratuitos-de-matheus-e-kauan-dilsinho-e-ju-marques/">Fato Amazônico</a>.</p>
    </>
  )
}
