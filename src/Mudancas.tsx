import { Link } from 'react-router'
import { mudanca, numero, reais, series, type Dados, type Serie } from './dados.ts'
import { Fonte } from './Grafico.tsx'

const valor = (s: Serie, v: number) => (s.unidade === 'reais' ? reais(v) : `${numero(v)} ${s.unidade}`)
const pct = (v: number) => v.toLocaleString('pt-BR', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' })

export default function Mudancas(dados: Dados) {
  const lista = series(dados)
    .flatMap((s) => {
      const m = mudanca(s)
      return m && m.variacao !== null ? [{ s, ...m, variacao: m.variacao }] : []
    })
    .sort((a, b) => Math.abs(b.variacao) - Math.abs(a.variacao))
  return (
    <>
      <h1>O que mudou</h1>
      <p className="abertura">
        A variação entre os dois anos mais recentes de cada série de Maués, da maior para a menor. Cada fonte publica no seu ritmo, por
        isso os anos não são os mesmos. Um número que sobe não é necessariamente bom, e a página não diz o motivo da mudança.
      </p>
      <ul className="servicos">
        {lista.map(({ s, antes, depois, de, para, variacao }) => (
          <li key={s.id}>
            <h2><Link to={s.rota}>{s.nome}</Link></h2>
            <p className="telefone">{pct(variacao)}</p>
            <p>De {valor(s, de)} em {antes} para {valor(s, para)} em {depois}.</p>
            <Fonte meta={s.meta} />
          </li>
        ))}
      </ul>
    </>
  )
}
