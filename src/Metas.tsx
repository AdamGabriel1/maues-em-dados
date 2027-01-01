import type { Dados } from './dados.ts'
import { Fonte } from './Grafico.tsx'
import { cumpriu, distancia, escrever, metas } from './metas.ts'

export default function Metas(dados: Dados) {
  const lista = metas(dados)
  return (
    <>
      <h1>Metas</h1>
      <p className="abertura">Maués alcançou {lista.filter(cumpriu).length} de {lista.length} metas do país que dá para acompanhar com dados públicos.</p>
      <p>A barra mostra Maués. O risco vermelho mostra a meta. Quase todas são metas do Brasil inteiro, e servem aqui como referência.</p>
      <ul className="metas">
        {lista.map((a) => {
          const topo = Math.max(a.alvo, a.valor) * 1.08
          return (
            <li key={a.nome} className="grafico">
              <h2>{a.nome}</h2>
              <p><strong className="grande">{escrever(a.valor, a)}</strong> em {a.ano}. {distancia(a)}</p>
              <div className="regua" role="img" aria-label={`Maués: ${escrever(a.valor, a)}. Meta: ${a.menor ? 'no máximo ' : ''}${escrever(a.alvo, a)}.`}>
                <span style={{ width: `${(100 * a.valor) / topo}%` }} /><i style={{ left: `${(100 * a.alvo) / topo}%` }} />
              </div>
              <p>Meta: {a.menor && 'no máximo '}{escrever(a.alvo, a)}. {a.prazo}. <a href={a.url}>{a.norma}</a></p>
              <p className="nota">{a.aviso}</p>
              <Fonte meta={a.meta} />
            </li>
          )
        })}
      </ul>
    </>
  )
}
