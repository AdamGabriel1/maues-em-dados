import { useState } from 'react'
import { Link } from 'react-router'
import { data, MESES, MESES_LONGOS, numero, reais, soma, type Dados } from './dados.ts'
import { anosDe, PARA_QUE, procurar, repassesDoAno, todasAsCompras, vale } from './dinheiro.ts'
import { PorAno } from './graficos.tsx'
import { BaixarCsv, Barras, Fonte, Grafico } from './Grafico.tsx'

const PAGINA = 15

export default function Dinheiro({ repasses, compras }: Dados) {
  const anos = anosDe(Object.keys(repasses.meses))
  const [ano, setAno] = useState(anos[0])
  const { meses, itens, total } = repassesDoAno(repasses, ano)
  const periodo = meses.length === 12 ? `em ${ano}` : `de ${MESES_LONGOS[meses[0].mes - 1]} a ${MESES_LONGOS[meses.at(-1)!.mes - 1]} de ${ano}`

  const anosEmendas = anosDe(repasses.emendas.map((e) => String(e.ano)))
  const [anoEmenda, setAnoEmenda] = useState(anosEmendas[0])
  const emendas = repasses.emendas.filter((e) => String(e.ano) === anoEmenda)
  const autores = [...new Set(emendas.map((e) => e.autor))].map((nome) => ({ nome, valor: soma(emendas.filter((e) => e.autor === nome).map((e) => e.valor)) }))
    .sort((a, b) => b.valor - a.valor)

  const todas = todasAsCompras(compras)
  const anosCompras = anosDe(todas.map((c) => c.data))
  const [anoCompra, setAnoCompra] = useState(anosCompras[0])
  const [busca, setBusca] = useState('')
  const [limite, setLimite] = useState(PAGINA)
  const lista = procurar(todas, anoCompra, busca)
  const seletor = (rotulo: string, valor: string, opcoes: string[], mudar: (v: string) => void) => (
    <label>{rotulo} <select className="solto" value={valor} onChange={(e) => mudar(e.target.value)}>
      {opcoes.map((o) => <option key={o}>{o}</option>)}
    </select></label>
  )

  return (
    <>
      <h1>Cadê o dinheiro?</h1>
      <p className="abertura">
        O governo federal repassou {reais(total)} à prefeitura de Maués {periodo}. Aqui está para que serve esse dinheiro e o que a prefeitura quis comprar.
      </p>

      <h2>O que veio de Brasília</h2>
      <p>{seletor('Ano', ano, anos, setAno)}</p>
      <div className="dupla">
        <Grafico
          titulo={`Repasses federais por finalidade, ${periodo}`} meta={repasses.meta} arquivo={`maues-repasses-${ano}`}
          nota="Só o que foi para a prefeitura, os fundos municipais e o SAAE. Não inclui dinheiro do estado, como o ICMS, nem impostos cobrados pela própria prefeitura."
          tabela={{ colunas: ['Repasse', 'Reais', 'Para que serve'], linhas: itens.map((i) => [i.nome, Math.round(i.valor), PARA_QUE[i.nome] ?? '']) }}
        >
          <Barras itens={itens} formato={reais} />
        </Grafico>
        <Grafico
          titulo={`Repasses federais por mês em ${ano}`} meta={repasses.meta} arquivo={`maues-repasses-por-mes-${ano}`}
          nota="Valores da época, sem corrigir a inflação. O governo corrige os meses mais novos."
          tabela={{ colunas: ['Mês', 'Reais'], linhas: meses.map((m) => [MESES_LONGOS[m.mes - 1], Math.round(m.total)]) }}
        >
          <PorAno barras dados={meses.map((m) => ({ ano: MESES[m.mes - 1], Repasses: m.total }))} series={['Repasses']} formato={reais} descricao={`Repasses por mês em ${ano}`} />
        </Grafico>
      </div>
      <h3 style={{ marginTop: '1.5rem' }}>Para que serve cada um</h3>
      <dl>{itens.map((i) => <div key={i.nome}><dt><strong>{i.nome}</strong></dt><dd className="explica">{PARA_QUE[i.nome]}</dd></div>)}</dl>

      <h2>Emendas parlamentares</h2>
      <p>Emenda é a parte do orçamento federal que deputados, senadores e bancadas escolhem para onde vai. Estes valores já estão somados nos repasses acima. <Link to="/emendas">Ver para que foi cada uma</Link></p>
      <p>{seletor('Ano do pagamento', anoEmenda, anosEmendas, setAnoEmenda)}</p>
      <Grafico
        titulo={`Emendas pagas a Maués em ${anoEmenda}, por autor`} meta={{ ...repasses.meta, ano_referencia: anoEmenda }} arquivo={`maues-emendas-${anoEmenda}`}
        nota="O ano é o do pagamento, não o da emenda. Os nomes estão como a fonte publica."
        tabela={{ colunas: ['Nº', 'Autor', 'Tipo', 'Quem recebeu', 'Reais'], linhas: emendas.map((e, i) => [i + 1, e.autor, e.tipo, e.destino, Math.round(e.valor)]) }}
      >
        <Barras itens={autores} formato={reais} />
      </Grafico>

      <h2>O que a prefeitura quis comprar</h2>
      <p>
        <strong>Preço combinado não é gasto.</strong> A lista mostra o valor vencedor de cada processo, com ou sem disputa. No registro de preços, a prefeitura pode comprar menos, ou nada.
        Para saber o que foi pago, <Link to="/pedido">pergunte à prefeitura</Link>.
      </p>
      <form className="filtros" role="search" onSubmit={(e) => e.preventDefault()}>
        <label className="busca">Procurar compra<input type="search" value={busca} placeholder="merenda, combustível, obra" onChange={(e) => { setBusca(e.target.value); setLimite(PAGINA) }} /></label>
        <label>Ano<select value={anoCompra} onChange={(e) => { setAnoCompra(e.target.value); setLimite(PAGINA) }}>{anosCompras.map((a) => <option key={a}>{a}</option>)}</select></label>
      </form>
      <p role="status">{numero(lista.length)} {lista.length === 1 ? 'processo' : 'processos'}, {reais(soma(lista.filter(vale).map((c) => c.homologado ?? 0)))} no valor vencedor{lista.every(vale) ? '' : ', sem contar os revogados e suspensos'}.</p>
      <ul className="compras">
        {lista.slice(0, limite).map((c) => (
          <li key={c.id}>
            <strong>{c.homologado ? reais(c.homologado) : c.estimado ? `Sem valor vencedor. Estimado: ${reais(c.estimado)}` : 'Sem valor informado'}</strong>
            <span>{c.objeto}</span>
            <span className="nota">
              {c.modalidade}{c.registro_de_precos && ', registro de preços'}. Publicado em {data(c.data)}.{!vale(c) && ` ${c.situacao}.`}{' '}
              <a href={`https://pncp.gov.br/app/editais/${compras.cnpj}/${c.id}`} aria-label={`Ver o processo ${c.id} no PNCP`}>Ver o processo</a>{' '}
              <Link to={`/pedido?assunto=compra&id=${c.id}`} aria-label={`Perguntar à prefeitura sobre o processo ${c.id}`}>Perguntar à prefeitura</Link>
            </span>
          </li>
        ))}
      </ul>
      <p className="botoes">
        {lista.length > limite && <button type="button" onClick={() => setLimite(limite + PAGINA)}>Mostrar mais</button>}
        <BaixarCsv meta={compras.meta} arquivo={`maues-compras-${anoCompra}`} tabela={{
          colunas: ['Processo', 'Data', 'Modalidade', 'Objeto', 'Estimado', 'Vencedor', 'Registro de preços', 'Situação'],
          linhas: lista.map((c) => [c.id, data(c.data), c.modalidade, c.objeto, c.estimado ?? '', c.homologado ?? '', c.registro_de_precos ? 'Sim' : 'Não', c.situacao]),
        }} />
      </p>
      <Fonte meta={compras.meta} />
    </>
  )
}
