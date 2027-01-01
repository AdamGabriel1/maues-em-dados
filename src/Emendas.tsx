import { Link } from 'react-router'
import { data, reais, soma } from './dados.ts'
import { paraQue, porAutor, situacao, type Emendas as Doc } from './emendas.ts'
import { Barras, BaixarCsv, Fonte, Grafico } from './Grafico.tsx'
import { ComJson } from './usarJson.tsx'

export default function Emendas() {
  return (
    <>
      <h1>Emendas: para quê?</h1>
      <p className="abertura">Para que serviria cada emenda parlamentar mandada a Maués, e o que a prefeitura declarou ter feito.</p>
      <ComJson<Doc> nome="emendas">{(doc) => <Conteudo {...doc} />}</ComJson>
    </>
  )
}

function Conteudo(doc: Doc) {
  const { meta, especiais, convenios, parcerias } = doc
  const comRelatorio = especiais.filter((e) => e.executado !== null)
  const autores = porAutor(doc)
  return (
    <>
      <h2>Dinheiro direto na conta</h2>
      <p>
        São as transferências especiais, conhecidas como “emendas Pix”: caem na conta da prefeitura sem convênio. Ela precisa publicar um relatório do que fez.
        {comRelatorio.length > 0 && <> Somando os {comRelatorio.length} relatórios mais novos, a prefeitura declarou <strong>{reais(soma(comRelatorio.map((e) => e.executado!)))} executados de {reais(soma(comRelatorio.map((e) => e.valor)))}</strong>.</>}
      </p>
      <p>
        <strong>Isto é o que foi declarado, não uma conclusão nossa.</strong> O relatório é parcial e pode estar incompleto, e uma gestão pode responder por dinheiro recebido por outra.
        Para saber mais, <Link to="/pedido?assunto=repasses">pergunte à prefeitura</Link>.
      </p>
      <ul className="compras">
        {especiais.map((e, i) => (
          <li key={i}>
            <strong>{reais(e.valor)}</strong>
            <span>{e.areas.join(', ')}</span>
            <span>{situacao(e)}{e.declarado_em && `, em relatório de ${data(e.declarado_em)}`}.</span>
            <span className="nota">Emenda de {e.ano}. Autoria: {e.autor}.</span>
          </li>
        ))}
      </ul>

      <h2>Obras e compras por convênio</h2>
      <p>No convênio o governo federal combina o que vai ser feito e solta o dinheiro por partes. Abra cada um no Portal da Transparência para ver a situação de hoje e quanto já foi liberado.</p>
      <ul className="compras">
        {convenios.map((c) => (
          <li key={c.numero}>
            <strong>{reais(c.valor)}</strong><span>{c.objeto}</span>
            <span className="nota">Convênio {c.numero}{c.publicado && `, publicado em ${data(c.publicado)}`}. <a href={`https://portaldatransparencia.gov.br/convenios/${c.numero}`} aria-label={`Ver a situação do convênio ${c.numero}`}>Ver a situação</a></span>
          </li>
        ))}
      </ul>

      <h2>Reforço para saúde e assistência</h2>
      <p>Vai para os fundos municipais e paga o funcionamento dos serviços. “Em execução” quer dizer que o prazo está aberto, não que o dinheiro já foi gasto.</p>
      <ul className="compras">
        {parcerias.map((p, i) => (
          <li key={i}>
            <strong>{reais(p.valor)}</strong><span>{paraQue(p.objeto)}</span>
            <span className="nota">{p.situacao}{p.inicio && p.fim && `, de ${data(p.inicio)} a ${data(p.fim)}`}. Autoria: {p.autor}.</span>
          </li>
        ))}
      </ul>

      <h2>Quem mandou</h2>
      <Grafico
        titulo="Valor das emendas por autoria" meta={meta} arquivo="maues-emendas-por-autoria"
        nota="Soma transferências especiais não impedidas e reforços para saúde e assistência. A fonte não informa a autoria dos convênios. Mandar mais dinheiro não quer dizer que ele virou obra."
        tabela={{ colunas: ['Autoria', 'Reais'], linhas: autores.map((a) => [a.nome, Math.round(a.valor)]) }}
      >
        <Barras itens={autores} formato={reais} />
      </Grafico>
      <p className="botoes"><BaixarCsv meta={meta} arquivo="maues-emendas-detalhe" tabela={{
        colunas: ['Tipo', 'Data ou ano', 'Autoria', 'Para quê', 'Situação', 'Reais'],
        linhas: [
          ...especiais.map((e) => ['Transferência especial', e.ano, e.autor, e.areas.join(', '), situacao(e), e.valor]),
          ...convenios.map((c) => ['Convênio', c.publicado ?? '', '', c.objeto, `Convênio ${c.numero}`, c.valor]),
          ...parcerias.map((p) => ['Reforço', p.inicio ?? '', p.autor, paraQue(p.objeto), p.situacao, p.valor]),
        ],
      }} /></p>
      <Fonte meta={meta} />
    </>
  )
}
