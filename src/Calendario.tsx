import { Link } from 'react-router'
import { CALENDARIO, COLHEITA, DEFESOS, diaMes, doMes, EMBRAPA_CULTURAS, EMBRAPA_GUARANA, mesesDoPeriodo, MPA_DEFESOS, noPeriodo, PLANTIO } from './calendario.ts'
import { mediaMensal, MESES_LONGOS, metros, numero, soma, type Dados } from './dados.ts'
import { TabelaMeses } from './TabelaMeses.tsx'

/** Mediana de cada mês, a partir dos 365 dias da faixa histórica. */
function nivelPorMes(faixa: Dados['rio']['estacoes'][number]['faixa']) {
  return MESES_LONGOS.map((_, m) => {
    const dias = faixa.filter((_, i) => new Date(Date.UTC(2001, 0, 1 + i)).getUTCMonth() === m).map((f) => f[1])
    return soma(dias) / dias.length
  })
}

const lista = (itens: string[]) => (itens.length ? itens.join(', ') : 'nada marcado')

export default function Calendario({ rio, chuva }: Dados) {
  const hoje = new Date()
  const m = hoje.getMonth()
  const media = mediaMensal(Object.values(chuva.anos))
  const defesos = DEFESOS.filter((d) => noPeriodo(hoje, d))
  return (
    <>
      <h1>Calendário do rio e da roça</h1>
      <p className="abertura">O que se planta, o que se colhe, que peixe está protegido e como o rio costuma estar em cada mês.</p>
      <p>Depois de aberta uma vez, esta página funciona sem internet. No menu do navegador, escolha “Adicionar à tela inicial”.</p>
      <section className="grafico" aria-labelledby="agora">
        <h2 id="agora">Agora, em {MESES_LONGOS[m]}</h2>
        <ul>
          <li><strong>Plantar:</strong> {lista(doMes(PLANTIO, m + 1))}.</li>
          <li><strong>Colher:</strong> {lista(doMes(COLHEITA, m + 1))}.</li>
          <li><strong>Guaraná:</strong> {lista(doMes(CALENDARIO, m + 1))}.</li>
          <li><strong>Defeso:</strong> {defesos.length ? defesos.map((d) => `${d.peixes}, até ${diaMes(d.fim)}`).join('; ') : 'nenhum dos períodos desta página'}.</li>
          <li><strong>Chuva:</strong> em média, {numero(Math.round(media[m]))} mm no mês, na cidade.</li>
        </ul>
      </section>
      <h2>Defeso</h2>
      <p>No defeso é proibido pescar, transportar, guardar e vender estes peixes, para que possam se reproduzir.</p>
      <TabelaMeses titulo="defeso" coluna="Peixes" linhas={DEFESOS.map((d) => [`${d.peixes[0].toUpperCase()}${d.peixes.slice(1)} (${diaMes(d.inicio)} a ${diaMes(d.fim)})`, mesesDoPeriodo(d)])} />
      <p className="nota">
        As regras mudam e há exceções, como o manejo autorizado e a pesca para o sustento da família. O Idam também já incluiu caparari e
        surubim no período de novembro a março, e o pirarucu tem regras próprias. Confirme com o Ipaam, o Ibama ou a colônia de pescadores antes de pescar.
      </p>
      <p className="fonte">Fonte: <a href={MPA_DEFESOS}>Ministério da Pesca, tabela de defesos vigentes</a>, consultada em 31/12/2026.</p>
      <h2>Época de plantar</h2>
      <TabelaMeses titulo="época de plantar" coluna="Cultura" linhas={PLANTIO} />
      <h2>Época de colher</h2>
      <TabelaMeses titulo="época de colher" coluna="Cultura" linhas={COLHEITA} />
      <p className="nota">
        A mandioca é colhida de 7 a 8 meses depois do plantio na várzea e 12 meses depois na terra firme. O abacaxi pode ser plantado o ano
        todo. O calendário vale para o Amazonas e varia com a chuva e a cheia de cada ano: na várzea, confira o rio antes.
      </p>
      <p className="fonte">Fonte: <a href={EMBRAPA_CULTURAS}>Embrapa Amazônia Ocidental, Calendário Agrícola</a>, 2005.</p>
      <h2>Guaraná</h2>
      <TabelaMeses titulo="cultivo do guaraná" linhas={CALENDARIO} />
      <p className="fonte">Fonte: <a href={EMBRAPA_GUARANA}>Embrapa Amazônia Ocidental, Instrução Técnica 14</a>, 2001. <Link to="/guarana">Ver a produção</Link>.</p>
      <h2>Rio</h2>
      <ul>
        {rio.estacoes.map((e) => {
          const niveis = nivelPorMes(e.faixa)
          const [cheia, seca] = [Math.max(...niveis), Math.min(...niveis)]
          return (
            <li key={e.codigo}>
              Rio {e.rio} em {e.nome}: costuma estar mais cheio em {MESES_LONGOS[niveis.indexOf(cheia)]} e mais seco em{' '}
              {MESES_LONGOS[niveis.indexOf(seca)]}, com {metros(Math.round(cheia - seca))} de diferença.
            </li>
          )
        })}
      </ul>
      <p className="fonte">Calculado com a mediana de cada dia nos anos anteriores. Fonte: <a href={rio.meta.url}>{rio.meta.fonte}</a>. <Link to="/rios">Ver o nível de hoje</Link>.</p>
    </>
  )
}
