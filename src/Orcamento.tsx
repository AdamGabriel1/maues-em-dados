import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { milhoes, porcento, type Dados } from './dados.ts'
import { Barras, Grafico } from './Grafico.tsx'
import { CORES, eixo, Legenda, margem, GRADE, cursor } from './graficos.tsx'

export default function Orcamento({ orcamento }: Dados) {
  const { meta, municipios } = orcamento
  const { anos } = municipios[0]
  const [ano, setAno] = useState(anos.at(-1)!.ano)
  const contas = anos.find((a) => a.ano === ano)!
  const areas = Object.entries(contas.funcoes).map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor)
  const origens = Object.entries(contas.origens ?? {}).map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor)
  const comAno = municipios.flatMap((m) => m.anos.filter((a) => a.ano === ano).map((a) => ({ nome: m.nome, contas: a })))
  const comparacao = areas.slice(0, 6).map(({ nome }) => ({
    nome, ...Object.fromEntries(comAno.map((m) => [m.nome, porcento(m.contas.funcoes[nome] ?? 0, m.contas.despesa)])),
  })) as Record<string, string | number>[]
  return (
    <>
      <h1>Orçamento da prefeitura</h1>
      <p className="abertura">
        Em {ano}, Maués gastou {milhoes(contas.despesa)}. De cada R$ 100 que entraram, R$ {porcento(contas.transferencias, contas.receita)} vieram
        de transferências, principalmente da União e do estado.
      </p>
      <p>
        <label>Ano <select className="solto" value={ano} onChange={(e) => setAno(Number(e.target.value))}>
          {anos.toReversed().map((a) => <option key={a.ano}>{a.ano}</option>)}
        </select></label>
      </p>
      <h2 className="so-leitor">Gráficos</h2>
      <div className="dupla">
        <Grafico
          titulo={`Para onde foi o dinheiro em ${ano}`} meta={meta} arquivo={`maues-despesas-${ano}`}
          tabela={{ colunas: ['Área', 'Reais', '% da despesa'], linhas: areas.map((a) => [a.nome, a.valor, porcento(a.valor, contas.despesa)]) }}
        >
          <Barras itens={areas.slice(0, 10)} formato={milhoes} />
          {areas.length > 10 && <p className="nota">As 10 maiores áreas. A tabela tem todas.</p>}
        </Grafico>
        <Grafico
          titulo={`Parte da despesa em cada área em ${ano}`} meta={meta} arquivo={`comparacao-despesas-${ano}`}
          nota={`As seis maiores áreas de Maués, em % da despesa de cada município.${comAno.length < municipios.length ? ' Falta município sem declaração publicada nesse ano.' : ''}`}
          tabela={{ colunas: ['Área', ...comAno.map((m) => `${m.nome} (%)`)], linhas: comparacao.map((c) => [c.nome, ...comAno.map((m) => c[m.nome])]) }}
        >
          <Legenda itens={comAno.map((m) => [m.nome, CORES[municipios.findIndex((x) => x.nome === m.nome)]])} />
          <ResponsiveContainer width="100%" height={420}>
            <BarChart data={comparacao} layout="vertical" margin={margem} barGap={2} title="Parte da despesa por área e município">
              <CartesianGrid horizontal={false} stroke={GRADE} />
              <XAxis type="number" {...eixo} tickFormatter={(v) => `${v}%`} />
              <YAxis type="category" dataKey="nome" {...eixo} axisLine={false} width={112} interval={0} />
              <Tooltip formatter={(v) => `${v}%`} cursor={cursor} />
              {comAno.map((m) => <Bar key={m.nome} dataKey={m.nome} fill={CORES[municipios.findIndex((x) => x.nome === m.nome)]} isAnimationActive={false} />)}
            </BarChart>
          </ResponsiveContainer>
        </Grafico>
      </div>
      {origens.length > 0 ? (
        <Grafico
          titulo={`De onde veio o dinheiro em ${ano}`} meta={meta} arquivo={`maues-receitas-${ano}`}
          nota="Receita já descontadas as deduções. Antes de 2018 a classificação era outra e não há esta divisão."
          tabela={{ colunas: ['Origem', 'Reais', '% da receita'], linhas: origens.map((a) => [a.nome, a.valor, porcento(a.valor, contas.receita)]) }}
        >
          <Barras itens={origens} formato={milhoes} />
        </Grafico>
      ) : <p>Não há divisão da receita por origem para {ano}.</p>}
      <Grafico
        titulo="Receita e despesa por ano" meta={meta} arquivo="maues-receita-e-despesa"
        nota="Valores da época, sem corrigir a inflação: parte do crescimento é só aumento de preços."
        tabela={{ colunas: ['Ano', 'Receita', 'Despesa', 'Transferências recebidas'], linhas: anos.map((a) => [String(a.ano), a.receita, a.despesa, a.transferencias]) }}
      >
        <Legenda itens={[['Receita', CORES[0]], ['Despesa', CORES[1]]]} />
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={anos} margin={margem} title="Receita e despesa por ano; use as setas para percorrer os anos">
            <CartesianGrid vertical={false} stroke={GRADE} />
            <XAxis dataKey="ano" {...eixo} minTickGap={24} />
            <YAxis {...eixo} axisLine={false} width={76} tickFormatter={(v) => `R$\u00a0${v / 1e6}\u00a0mi`} />
            <Tooltip formatter={(v) => milhoes(Number(v))} />
            <Line dataKey="receita" name="Receita" stroke={CORES[0]} strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line dataKey="despesa" name="Despesa" stroke={CORES[1]} strokeWidth={2} dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </Grafico>
    </>
  )
}
