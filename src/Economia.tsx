import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { milhoes, numero, porcento, reais, SETORES, type Dados } from './dados.ts'
import { Barras, Grafico } from './Grafico.tsx'
import { CORES, eixo, GRADE, margem } from './graficos.tsx'

const setores = Object.entries(SETORES) as [keyof typeof SETORES, string][]

export default function Economia({ economia }: Dados) {
  const { meta, pib, lavouras, rebanho } = economia
  const ultimo = pib.at(-1)!
  const comSetor = pib.findLast((p) => setores.every(([k]) => p[k] !== null))!
  const partes = setores.map(([k, nome]) => ({ nome, valor: comSetor[k]! })).sort((a, b) => b.valor - a.valor)
  const principal = lavouras.itens[0]
  const totalLavouras = lavouras.itens.reduce((t, i) => t + i.valor, 0)
  return (
    <>
      <h1>Economia</h1>
      <p className="abertura">
        Em {ultimo.ano}, tudo o que Maués produziu (o PIB) somou {milhoes(ultimo.total)}. Em {comSetor.ano}, último ano com a divisão por
        setor, {porcento(comSetor.publico!, comSetor.total)}% vinham da administração, da educação e da saúde públicas.
      </p>
      <Grafico
        titulo="PIB por ano" meta={meta} arquivo="maues-pib"
        nota="Valores da época, sem corrigir a inflação: parte do crescimento é só aumento de preços."
        tabela={{
          colunas: ['Ano', 'PIB (R$)', ...setores.map((s) => s[1])],
          linhas: pib.map((p) => [String(p.ano), p.total, ...setores.map(([k]) => p[k] ?? 'não publicado')]),
        }}
      >
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={pib} margin={margem} title="PIB de Maués por ano; use as setas para percorrer os anos">
            <CartesianGrid vertical={false} stroke={GRADE} />
            <XAxis dataKey="ano" {...eixo} minTickGap={24} />
            <YAxis {...eixo} axisLine={false} width={76} tickFormatter={(v) => `R$\u00a0${v / 1e6}\u00a0mi`} />
            <Tooltip formatter={(v) => milhoes(Number(v))} />
            <Line dataKey="total" name="PIB" stroke={CORES[0]} strokeWidth={2} dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </Grafico>
      <div className="dupla">
        <Grafico
          titulo={`De onde vem o PIB, ${comSetor.ano}`} meta={meta} arquivo={`maues-pib-por-setor-${comSetor.ano}`}
          tabela={{ colunas: ['Setor', 'Reais', '% do PIB'], linhas: partes.map((p) => [p.nome, p.valor, porcento(p.valor, comSetor.total)]) }}
        >
          <Barras itens={partes} formato={milhoes} />
        </Grafico>
        <Grafico
          titulo={`Valor das lavouras em ${lavouras.ano}`} meta={meta} arquivo={`maues-lavouras-${lavouras.ano}`}
          nota={`${principal.nome.replace(/ \(.*/, '')} é ${porcento(principal.valor, totalLavouras)}% do valor. Só entra o que o IBGE estima; a pesca e o extrativismo ficam fora.`}
          tabela={{
            colunas: ['Produto', 'Quantidade', 'Unidade', 'Valor (R$)'],
            linhas: lavouras.itens.map((i) => [i.nome, i.quantidade, i.unidade, i.valor]),
          }}
        >
          <Barras itens={lavouras.itens.map((i) => ({ nome: i.nome, valor: i.valor }))} formato={reais} />
        </Grafico>
      </div>
      <Grafico
        titulo={`Criação de animais em ${rebanho.ano}, em cabeças`} meta={meta} arquivo={`maues-rebanho-${rebanho.ano}`}
        tabela={{ colunas: ['Animal', 'Cabeças'], linhas: rebanho.itens.map((i) => [i.nome, i.cabecas]) }}
      >
        <Barras itens={rebanho.itens.map((i) => ({ nome: i.nome, valor: i.cabecas }))} formato={numero} />
      </Grafico>
    </>
  )
}
