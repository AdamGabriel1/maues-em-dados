import { useState } from 'react'
import { atividades } from './atividades.ts'
import { numero, type Dados, type Meta } from './dados.ts'
import { Fonte } from './Grafico.tsx'

export default function Aula(dados: Dados) {
  const [respostas, setRespostas] = useState(false)
  const lista = atividades(dados)
  const fontes: Meta[] = [dados.serie.meta, dados.populacao.meta, dados.guarana.meta, dados.rio.meta, dados.saneamento.meta]
  return (
    <div className="texto aula">
      <h1>Sala de aula</h1>
      <p className="abertura">Exercícios com números de Maués, prontos para imprimir. As respostas são calculadas com os dados do site.</p>
      <div className="resultado nao-imprime">
        <label className="marcar"><input type="checkbox" checked={respostas} onChange={(e) => setRespostas(e.target.checked)} /> Incluir as respostas no fim</label>
        <button type="button" onClick={() => print()}>Imprimir</button>
      </div>
      <p className="so-papel">Nome: ______________________________________ Turma: __________</p>
      {lista.map(({ titulo, tema, tabela, perguntas }, i) => (
        <section key={titulo} className="atividade">
          <h2>{i + 1}. {titulo}</h2>
          <p className="nota">{tema}</p>
          <table>
            <thead><tr>{tabela.colunas.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
            <tbody>
              {tabela.linhas.map(([nome, ...valores]) => (
                <tr key={nome}><th scope="row">{nome}</th>{valores.map((v, j) => <td key={j}>{typeof v === 'number' ? numero(v) : v}</td>)}</tr>
              ))}
            </tbody>
          </table>
          <Fonte meta={fontes[i]} />
          <ol type="a">{perguntas.map(([p]) => <li key={p}>{p}<span className="linhas" /></li>)}</ol>
        </section>
      ))}
      {respostas && (
        <section className="respostas">
          <h2>Respostas</h2>
          {lista.map(({ titulo, perguntas }, i) => (
            <section key={titulo}><h3>{i + 1}. {titulo}</h3><ol type="a">{perguntas.map(([p, r]) => <li key={p}>{r}</li>)}</ol></section>
          ))}
        </section>
      )}
    </div>
  )
}
