import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { data, diaDoAno, metros, ultimaMedicao, type Dados, type Estacao, type Meta } from './dados.ts'
import { Grafico } from './Grafico.tsx'
import { CORES, eixo, Legenda, margem } from './graficos.tsx'

const nomeDoDia = (i: number) => new Date(Date.UTC(2001, 0, 1 + i)).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const MESES = Array.from({ length: 12 }, (_, m) => diaDoAno(`2001-${String(m + 1).padStart(2, '0')}-01`))
const DIA = 864e5

/** Marcas do eixo a cada 2 ou 4 metros, cobrindo toda a faixa. */
function marcas(faixa: Estacao['faixa'], recentes: number[]) {
  const menor = Math.min(...recentes, ...faixa.map((f) => f[0]))
  const maior = Math.max(...recentes, ...faixa.map((f) => f[2]))
  const passo = maior - menor > 1600 ? 400 : 200
  const inicio = Math.floor(menor / passo)
  return Array.from({ length: Math.ceil(maior / passo) - inicio + 1 }, (_, i) => (inicio + i) * passo)
}

/** Texto curto que situa a última medição na história da estação. */
function situacao({ cm, minimo, mediana, maximo }: ReturnType<typeof ultimaMedicao>) {
  if (cm > maximo) return 'acima do maior valor já medido nesta época'
  if (cm < minimo) return 'abaixo do menor valor já medido nesta época'
  const diferenca = cm - mediana
  if (Math.abs(diferenca) < 10) return 'perto do normal para a época'
  return `${metros(Math.abs(diferenca))} ${diferenca > 0 ? 'acima' : 'abaixo'} do normal para a época`
}

function Rio({ estacao, meta }: { estacao: Estacao; meta: Meta }) {
  const ultima = ultimaMedicao(estacao)
  const ano = Number(ultima.dia.slice(0, 4))
  const doAno = (a: number) => new Map(estacao.recente.filter(([d]) => d.startsWith(String(a))).map(([d, cm]) => [diaDoAno(d), cm]))
  const atual = doAno(ano)
  const pontos = estacao.faixa.map(([minimo, mediana, maximo], dia) => ({ dia, faixa: [minimo, maximo], mediana, atual: atual.get(dia) }))
  const ticks = marcas(estacao.faixa, estacao.recente.map((r) => r[1]))
  const atraso = Math.floor((Date.now() - Date.parse(ultima.dia)) / DIA)
  return (
    <Grafico
      titulo={`Rio ${estacao.rio} em ${estacao.nome}${estacao.nome === estacao.municipio ? '' : ` (${estacao.municipio})`}`}
      meta={meta} arquivo={`rio-${estacao.codigo}`}
      nota={`Maior nível medido: ${metros(estacao.maior.cm)}, em ${data(estacao.maior.data)}. Menor: ${metros(estacao.menor.cm)}, em ${data(estacao.menor.data)}. Medições desde ${estacao.inicio}, com falhas em alguns períodos.`}
      tabela={{ colunas: ['Dia', 'Nível (cm)'], linhas: estacao.recente.toReversed().map(([d, cm]) => [data(d), cm]) }}
    >
      <p>
        <strong>{metros(ultima.cm)} em {data(ultima.dia)}</strong>, {situacao(ultima)}.
        {atraso > 7 && ' É a última leitura publicada: esta estação não tem sensor automático ou está sem transmitir.'}
      </p>
      <Legenda itens={[[String(ano), CORES[1]], ['Mediana dos anos anteriores', CORES[0]], ['Do menor ao maior já medido no dia', '#cfe3db']]} />
      <ResponsiveContainer width="100%" height={300}>
        <ComposedChart data={pontos} margin={margem} title={`Nível do rio em ${estacao.nome} ao longo do ano`}>
          <CartesianGrid vertical={false} stroke="#dbe2dd" />
          <XAxis dataKey="dia" type="number" domain={[0, 364]} ticks={MESES} tickFormatter={(i) => nomeDoDia(i).replace(/^\d+ de /, '').replace('.', '')} {...eixo} />
          <YAxis {...eixo} axisLine={false} width={52} ticks={ticks} domain={[ticks[0], ticks.at(-1)!]} tickFormatter={(v) => `${v / 100}\u00a0m`} />
          <Tooltip labelFormatter={(i) => nomeDoDia(Number(i))} formatter={(v) => (Array.isArray(v) ? v.map((x) => metros(Number(x))).join(' a ') : metros(Number(v)))} />
          <Area dataKey="faixa" name="Já medido" stroke="none" fill="#cfe3db" isAnimationActive={false} />
          <Line dataKey="mediana" name="Mediana" stroke={CORES[0]} strokeWidth={1.5} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
          <Line dataKey="atual" name={String(ano)} stroke={CORES[1]} strokeWidth={2.5} dot={false} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </Grafico>
  )
}

export default function Rios({ rio }: Dados) {
  return (
    <>
      <h1>Rios</h1>
      <p className="abertura">
        O nível dos rios em Maués e nas duas cidades vizinhas com medição automática, comparado com os anos anteriores.
      </p>
      <p>
        Cada régua tem seu próprio zero. Compare um rio com a história dele, nunca o número de uma cidade com o de outra. Este painel
        não é um alerta: em caso de cheia ou seca, siga a Defesa Civil e o <a href="https://www.sgb.gov.br/sace/">monitoramento do SGB</a>.
      </p>
      {rio.estacoes.map((e) => <Rio key={e.codigo} estacao={e} meta={rio.meta} />)}
    </>
  )
}
