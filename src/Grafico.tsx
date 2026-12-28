import { useId, type ReactNode } from 'react'
import { data, desatualizado, numero, paraCsv, type Meta, type Tabela } from './dados.ts'
import { baixarImagem } from './imagem.ts'

export function Fonte({ meta }: { meta: Meta }) {
  return (
    <p className="fonte">
      Fonte: <a href={meta.url}>{meta.fonte}</a>, {meta.ano_referencia}. Coletado em {data(meta.coletado_em)}.
      {desatualizado(meta.coletado_em) && <strong className="antigo"> Atenção: a coleta está atrasada e pode haver dados mais novos na fonte.</strong>}
    </p>
  )
}

export function BaixarCsv({ tabela, meta, arquivo }: { tabela: Tabela; meta: Meta; arquivo: string }) {
  function baixar() {
    const url = URL.createObjectURL(new Blob([paraCsv(tabela, meta)], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `${arquivo}.csv`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <button type="button" onClick={baixar}>
      Baixar CSV
    </button>
  )
}

type Props = { titulo: string; nota?: ReactNode; tabela: Tabela; meta: Meta; arquivo: string; children: ReactNode }

export function Grafico({ titulo, nota, tabela, meta, arquivo, children }: Props) {
  const id = useId()
  return (
    <figure className="grafico" aria-labelledby={id}>
      <h3 id={id}>{titulo}</h3>
      {children}
      {nota && <p className="nota">{nota}</p>}
      <div className="acoes">
        <details>
          <summary>Ver tabela</summary>
          <div className="rolagem" tabIndex={0} role="region" aria-label={`Tabela: ${titulo}`}>
            <table>
              <thead>
                <tr>{tabela.colunas.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
              </thead>
              <tbody>
                {tabela.linhas.map(([primeira, ...resto]) => (
                  <tr key={primeira}>
                    <th scope="row">{primeira}</th>
                    {resto.map((v, i) => <td key={i}>{typeof v === 'number' ? numero(v) : v}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
        <div className="botoes">
          <BaixarCsv tabela={tabela} meta={meta} arquivo={arquivo} />
          <button type="button" onClick={(e) => baixarImagem(e.currentTarget.closest('figure')!, meta, arquivo)}>Baixar PNG</button>
        </div>
      </div>
      <Fonte meta={meta} />
    </figure>
  )
}

/** Barras horizontais em HTML: rótulo e valor sempre visíveis, sem depender de toque. */
export function Barras({ itens, total, formato = numero }: { itens: { nome: string; valor: number }[]; total?: number; formato?: (n: number) => string }) {
  const maximo = total ?? Math.max(1, ...itens.map((i) => i.valor))
  return (
    <ul className="barras">
      {itens.map((i) => (
        <li key={i.nome}>
          <span>{i.nome}</span>
          <strong>{formato(i.valor)}</strong>
          <span className="trilho"><span style={{ width: `${(100 * i.valor) / (maximo || 1)}%` }} /></span>
        </li>
      ))}
    </ul>
  )
}
