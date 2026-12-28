import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { MESES, milhoes, numero, porcento, reais, SECOES, SETORES, soma, type Dados, type Producao } from './dados.ts'
import { Barras, Grafico } from './Grafico.tsx'
import { CORES, eixo, GRADE, margem, PorAno } from './graficos.tsx'

const setores = Object.entries(SETORES) as [keyof typeof SETORES, string][]

export default function Economia({ economia, emprego, caged }: Dados) {
  const meses = Object.entries(caged.meses).map(([m, v]) => ({
    mes: `${MESES[Number(m.slice(5)) - 1]}/${m.slice(2, 4)}`, ...v, saldo: v.admissoes - v.desligamentos,
  }))
  const doze = meses.slice(-12)
  const saldo = soma(doze.map((m) => m.saldo))
  const porSetor = Object.entries(caged.setores_12_meses)
    .map(([s, v]) => ({ nome: SECOES[s] ?? 'Sem classificação', ...v }))
    .sort((a, b) => b.admissoes - a.admissoes)
  const { meta, pib, lavouras, rebanho, extrativismo, aquicultura } = economia
  const ocupacao = Object.entries(emprego.municipios[0].anos).sort()
  const [anoEmprego, trabalho] = ocupacao.at(-1)!
  const producao = (titulo: string, p: Producao, arquivo: string, nota: string) => (
    <Grafico
      titulo={`${titulo} em ${p.ano}`} meta={meta} arquivo={`maues-${arquivo}-${p.ano}`} nota={nota}
      tabela={{ colunas: ['Produto', 'Quantidade', 'Unidade', 'Valor (R$)'], linhas: p.itens.map((i) => [i.nome, i.quantidade, i.unidade, i.valor]) }}
    >
      <Barras itens={p.itens.map((i) => ({ nome: i.nome, valor: i.valor }))} formato={reais} />
    </Grafico>
  )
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
      <h2 className="so-leitor">Gráficos</h2>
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
          nota={`${principal.nome.replace(/ \(.*/, '')} é ${porcento(principal.valor, totalLavouras)}% do valor. Só entra o que o IBGE estima; o extrativismo aparece mais abaixo.`}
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

      <h2>Admissões e demissões com carteira</h2>
      <p>
        Nos 12 meses até {doze.at(-1)!.mes}, houve {numero(soma(doze.map((m) => m.admissoes)))} admissões e{' '}
        {numero(soma(doze.map((m) => m.desligamentos)))} desligamentos em Maués. O saldo foi de{' '}
        {saldo.toLocaleString('pt-BR', { signDisplay: 'exceptZero' })} vagas. Só conta emprego com carteira assinada.
      </p>
      <div className="dupla">
        <Grafico
          titulo="Admissões e desligamentos por mês" meta={caged.meta} arquivo="maues-admissoes-e-desligamentos"
          nota="Inclui declarações entregues fora do prazo. Os meses recentes ainda podem mudar."
          tabela={{ colunas: ['Mês', 'Admissões', 'Desligamentos', 'Saldo'], linhas: meses.map((m) => [m.mes, m.admissoes, m.desligamentos, m.saldo]) }}
        >
          <PorAno
            dados={meses.map((m) => ({ ano: m.mes, Admissões: m.admissoes, Desligamentos: m.desligamentos }))}
            series={['Admissões', 'Desligamentos']} descricao="Admissões e desligamentos por mês"
          />
        </Grafico>
        <Grafico
          titulo="Admissões por setor nos últimos 12 meses" meta={caged.meta} arquivo="maues-admissoes-por-setor"
          tabela={{ colunas: ['Setor', 'Admissões', 'Desligamentos'], linhas: porSetor.map((s) => [s.nome, s.admissoes, s.desligamentos]) }}
        >
          <Barras itens={porSetor.slice(0, 8).map((s) => ({ nome: s.nome, valor: s.admissoes }))} />
        </Grafico>
      </div>

      <h2>Floresta e pesca criada</h2>
      <div className="dupla">
        {producao('Extrativismo vegetal', extrativismo, 'extrativismo', 'Valor do que foi tirado da floresta, estimado pelo IBGE.')}
        {producao('Peixe de criação', aquicultura, 'aquicultura', '“Peixes” é o total; as outras linhas fazem parte dele. A pesca em rios e lagos não é medida por esta pesquisa.')}
      </div>

      <h2>Trabalho em empresas e órgãos</h2>
      <p>
        Em {anoEmprego}, {numero(trabalho.ocupados)} pessoas trabalhavam em empresas e órgãos com CNPJ em Maués, {numero(trabalho.assalariados)} delas
        com salário. Quem trabalha por conta própria sem CNPJ, na roça ou na pesca, não entra.
      </p>
      <div className="dupla">
        <Grafico
          titulo="Pessoas ocupadas por ano" meta={emprego.meta} arquivo="maues-pessoas-ocupadas" nota="A série do IBGE nesta forma começa em 2022."
          tabela={{ colunas: ['Ano', 'Ocupadas', 'Assalariadas', 'Salário médio (R$)'], linhas: ocupacao.map(([a, v]) => [a, v.ocupados, v.assalariados, v.salario_medio ?? '']) }}
        >
          <PorAno dados={ocupacao.map(([a, v]) => ({ ano: a, Ocupadas: v.ocupados }))} series={['Ocupadas']} descricao="Pessoas ocupadas" barras />
        </Grafico>
        <Grafico
          titulo={`Onde trabalham, ${emprego.setores.ano}`} meta={emprego.meta} arquivo={`maues-ocupacao-por-setor-${emprego.setores.ano}`}
          nota="Setores com pouquíssimas empresas são mantidos em sigilo pelo IBGE e não aparecem."
          tabela={{ colunas: ['Setor', 'Pessoas'], linhas: emprego.setores.itens.map((s) => [s.nome, s.pessoas]) }}
        >
          <Barras itens={emprego.setores.itens.slice(0, 8).map((s) => ({ nome: s.nome, valor: s.pessoas }))} />
        </Grafico>
      </div>
    </>
  )
}
