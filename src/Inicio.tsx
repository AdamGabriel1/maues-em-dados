import { Link } from 'react-router'
import { numero, porcento, type Dados } from './dados.ts'
import { Fonte } from './Grafico.tsx'

export default function Inicio({ escolas, serie }: Dados) {
  const atual = serie.dados.at(-1)!
  const primeiro = serie.dados[0]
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
    </>
  )
}
