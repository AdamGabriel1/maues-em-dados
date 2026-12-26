import { Link } from 'react-router'
import { data, decimal, metros, milhoes, numero, porcento, situacao, soma, ultimaMedicao, ultimoAno, type Dados } from './dados.ts'
import { Fonte } from './Grafico.tsx'

export default function Inicio({ escolas, serie, populacao, orcamento, rio, economia, saneamento, queimadas, chuva, guarana, ideb, mortalidade }: Dados) {
  const atual = serie.dados.at(-1)!
  const primeiro = serie.dados[0]
  const { estimativas } = populacao.municipios[0]
  const contas = orcamento.municipios[0].anos.at(-1)!
  const parintins = rio.estacoes.find((e) => e.nome === 'Parintins')!
  const medicao = ultimaMedicao(parintins)
  const pib = economia.pib.at(-1)!
  const casas = saneamento.municipios[0]
  const safra = guarana.anos.at(-1)!
  const anoFocos = Number(queimadas.ate.slice(0, 4))
  const anoChuva = ultimoAno(chuva.anos) - 1
  const meses = chuva.anos[anoChuva]
  const notas = ideb.etapas.anos_iniciais[0].redes['Pública']
  const taxas = mortalidade.locais[0].anos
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
      <p>Precisa de um número de emergência ou de um serviço? Veja os <Link to="/servicos">telefones</Link>.</p>
      <dl className="numeros">
        <div><dt>População estimada em {ultimoAno(estimativas)}</dt><dd>{numero(estimativas[ultimoAno(estimativas)])}</dd><Link to="/populacao">Ver população</Link></div>
        <div><dt>IDEB dos anos iniciais em {ultimoAno(notas)}</dt><dd>{decimal(notas[ultimoAno(notas)])}</dd><Link to="/escolas">Ver escolas</Link></div>
        <div><dt>Mortalidade infantil em {ultimoAno(taxas)}</dt><dd>{decimal(taxas[ultimoAno(taxas)])} por mil</dd><Link to="/saude">Ver saúde</Link></div>
        <div><dt>Economia (PIB) em {pib.ano}</dt><dd>{milhoes(pib.total)}</dd><Link to="/economia">Ver economia</Link></div>
        <div><dt>Despesa da prefeitura em {contas.ano}</dt><dd>{milhoes(contas.despesa)}</dd><Link to="/orcamento">Ver orçamento</Link></div>
        <div><dt>Domicílios com esgoto em rede, {saneamento.meta.ano_referencia}</dt><dd>{porcento(casas.esgoto.rede, casas.domicilios)}%</dd><Link to="/saneamento">Ver saneamento</Link></div>
        <div><dt>Rio Amazonas em Parintins, {data(medicao.dia)}</dt><dd>{metros(medicao.cm)}</dd><p>{situacao(medicao)}</p><Link to="/rios">Ver rios</Link></div>
        {meses && !meses.includes(null) && <div><dt>Chuva na cidade em {anoChuva}</dt><dd>{numero(Math.round(soma(meses as number[])))} mm</dd><Link to="/chuva">Ver chuva</Link></div>}
        <div><dt>Focos de calor em {anoFocos}, até {data(queimadas.ate)}</dt><dd>{numero(soma(queimadas.municipios[0].anos[anoFocos]))}</dd><Link to="/queimadas">Ver queimadas</Link></div>
        <div><dt>Guaraná colhido em {safra.ano}</dt><dd>{numero(safra.toneladas)} t</dd><Link to="/guarana">Ver guaraná</Link></div>
      </dl>
    </>
  )
}
