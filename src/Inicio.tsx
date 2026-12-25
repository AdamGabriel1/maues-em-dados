import { Link } from 'react-router'
import { data, metros, milhoes, numero, porcento, ultimaMedicao, ultimoAno, type Dados } from './dados.ts'
import { Fonte } from './Grafico.tsx'

export default function Inicio({ escolas, serie, populacao, orcamento, rio }: Dados) {
  const atual = serie.dados.at(-1)!
  const primeiro = serie.dados[0]
  const { estimativas } = populacao.municipios[0]
  const contas = orcamento.municipios[0].anos.at(-1)!
  const parintins = rio.estacoes.find((e) => e.nome === 'Parintins')!
  const medicao = ultimaMedicao(parintins)
  return (
    <>
      <h1 className="manchete">
        Em {atual.ano}, Maués tinha {numero(atual.matriculas)} matrículas em {numero(atual.escolas)} escolas. {porcento(atual.rurais, atual.escolas)}% das
        escolas ficavam na zona rural.
      </h1>
      <p className="abertura">
        Este painel reúne dados públicos do município, com a fonte de cada número e os arquivos para baixar.
      </p>
      <dl className="numeros">
        <div><dt>Escolas com internet em {atual.ano}</dt><dd>{numero(atual.com_internet)} de {numero(atual.escolas)}</dd></div>
        <div><dt>Escolas com internet em {primeiro.ano}</dt><dd>{numero(primeiro.com_internet)} de {numero(primeiro.escolas)}</dd></div>
        <div><dt>Matrículas em {primeiro.ano}</dt><dd>{numero(primeiro.matriculas)}</dd></div>
      </dl>
      <Fonte meta={escolas.meta} />
      <p><Link className="chamada" to="/escolas">Procurar uma escola</Link></p>
      <h2>Também no painel</h2>
      <dl className="numeros">
        <div><dt>População estimada em {ultimoAno(estimativas)}</dt><dd>{numero(estimativas[ultimoAno(estimativas)])}</dd><Link to="/populacao">Ver população</Link></div>
        <div><dt>Despesa da prefeitura em {contas.ano}</dt><dd>{milhoes(contas.despesa)}</dd><Link to="/orcamento">Ver orçamento</Link></div>
        <div><dt>Rio Amazonas em Parintins, {data(medicao.dia)}</dt><dd>{metros(medicao.cm)}</dd><Link to="/rios">Ver rios</Link></div>
      </dl>
    </>
  )
}
