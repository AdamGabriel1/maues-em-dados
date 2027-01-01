import { Coletas, Execucoes } from './Bastidores.tsx'
import { data, desatualizado, type Dados, type Meta } from './dados.ts'

export default function Monitor(dados: Dados) {
  const { fontes, dias } = dados.monitor
  const registros = Object.entries(dias).sort()
  const [ultimo, falhas] = registros.at(-1)!
  const metas = [...new Map(Object.values(dados as Record<string, { meta?: Meta }>).flatMap((d) => (d.meta && d !== dados.monitor ? [[d.meta.fonte, d.meta] as const] : []))).values()]
    .sort((a, b) => a.coletado_em.localeCompare(b.coletado_em))
  return (
    <>
      <h1>Monitor das fontes</h1>
      <p className="abertura">
        {falhas.length ? `${falhas.length} de ${fontes.length} fontes não responderam` : `As ${fontes.length} fontes responderam`} na última verificação, em {data(ultimo)}.
      </p>
      <p>
        Um programa visita cada endereço uma vez por dia e anota se ele respondeu. Uma falha pode ser do site do governo ou do caminho até ele, e
        não quer dizer que o dado esteja errado.
      </p>
      <div className="rolagem" tabIndex={0} role="region" aria-label="Tabela: situação das fontes" style={{ maxHeight: 'none' }}>
        <table>
          <thead><tr><th scope="col">Fonte</th><th scope="col">Em {data(ultimo)}</th><th scope="col">Dias sem resposta, de {registros.length} verificados</th></tr></thead>
          <tbody>
            {fontes.map((f) => (
              <tr key={f}>
                <th scope="row">{f}</th>
                <td>{falhas.includes(f) ? <strong className="antigo">Não respondeu</strong> : 'Respondeu'}</td>
                <td>{registros.filter(([, lista]) => lista.includes(f)).length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2>Idade dos dados</h2>
      <p>O período que cada fonte cobre e quando buscamos pela última vez. A coleta mais antiga vem primeiro.</p>
      <div className="rolagem" tabIndex={0} role="region" aria-label="Tabela: idade dos dados" style={{ maxHeight: 'none' }}>
        <table>
          <thead><tr><th scope="col">Dado</th><th scope="col">Período</th><th scope="col">Coletado em</th></tr></thead>
          <tbody>
            {metas.map((m) => (
              <tr key={m.fonte}>
                <th scope="row"><a href={m.url}>{m.fonte}</a></th>
                <td>{m.ano_referencia}</td>
                <td>{data(m.coletado_em)}{desatualizado(m.coletado_em) && <strong className="antigo"> (atrasada)</strong>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Coletas />
      <Execucoes />
    </>
  )
}
