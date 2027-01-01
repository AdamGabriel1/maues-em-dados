import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { numero, semAcento } from './dados.ts'
import { PorAno } from './graficos.tsx'
import { Grafico } from './Grafico.tsx'
import { daEscola, evolucao, ITENS, mudancasDaEscola, type HistoricoEscolar } from './historicoEscolar.ts'
import { ComJson } from './usarJson.tsx'

const SINAL: Record<string, string> = { 1: 'Sim', 0: 'Não', '-': 'Sem resposta' }

// No arquivo do INEP, os três caem juntos de 2012 para 2013 (energia: de 184 para 110 escolas).
const QUEBRA = 'De 2012 para 2013, muitas escolas deixaram de declarar energia, esgoto e banheiro ao mesmo tempo. Isso pode ser mudança no jeito de responder, e não perda de verdade: evite comparar antes e depois.'

export default function Historia() {
  return (
    <>
      <h1>Escola por escola</h1>
      <p className="abertura">O que cada escola de Maués tinha em cada ano, e o que mudou desde 2007.</p>
      <ComJson<HistoricoEscolar> nome="escolas-historico">{(doc) => <Conteudo {...doc} />}</ComJson>
    </>
  )
}

function Conteudo(doc: HistoricoEscolar) {
  const [params, setParams] = useSearchParams()
  const [item, setItem] = useState('internet')
  const [busca, setBusca] = useState('')
  const ultimo = Object.keys(doc.anos).at(-1)!
  const abertas = doc.anos[ultimo]
  const lista = Object.entries(doc.nomes).sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'))
  const filtrada = lista.filter(([, nome]) => semAcento(nome).includes(semAcento(busca)))
  const pedido = params.get('codigo') ?? ''
  const maior = Object.entries(abertas).sort((a, b) => b[1][0] - a[1][0])[0][0]
  const codigo = pedido in doc.nomes ? pedido : maior
  const linhas = daEscola(doc, codigo)
  const mudou = mudancasDaEscola(linhas)
  const serie = evolucao(doc, item)
  return (
    <>
      <h2>Uma escola</h2>
      <div className="filtros dois">
        <label className="busca">Procurar escola<input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
        <label>Escola<select value={codigo} onChange={(e) => setParams({ codigo: e.target.value }, { replace: true })}>
          {!filtrada.some(([c]) => c === codigo) && <option value={codigo}>{doc.nomes[codigo]}</option>}
          {filtrada.map(([c, nome]) => <option key={c} value={c}>{nome}{c in abertas ? '' : ' (fora do último censo)'}</option>)}
        </select></label>
      </div>
      {busca && <p role="status">{numero(filtrada.length)} {filtrada.length === 1 ? 'escola encontrada' : 'escolas encontradas'}.</p>}
      <Grafico
        titulo={`Alunos: ${doc.nomes[codigo]}`} meta={doc.meta} arquivo={`maues-escola-${codigo}`}
        nota={`Código INEP ${codigo}.${codigo in abertas ? '' : ` Não aparece em atividade no censo de ${ultimo}.`} O nome é o mais recente.`}
        tabela={{ colunas: ['Ano', 'Alunos', ...Object.values(ITENS)], linhas: linhas.map((l) => [l.ano, l.matriculas, ...Object.keys(ITENS).map((k) => SINAL[l.itens[k]])]) }}
      >
        <PorAno dados={linhas.map((l) => ({ ano: l.ano, Alunos: l.matriculas }))} series={['Alunos']} descricao={`Alunos por ano em ${doc.nomes[codigo]}`} barras />
      </Grafico>
      <h3 style={{ marginTop: '1.5rem' }}>O que a escola diz que tem</h3>
      {mudou.length > 0 && <ul>{mudou.map((m) => <li key={m.nome}><strong>{m.nome}</strong>: {m.ganhou ? 'passou a ter' : 'deixou de ter'}, pelo censo de {m.desde}.</li>)}</ul>}
      <div className="rolagem" tabIndex={0} role="region" aria-label="Tabela: o que a escola tem em cada ano" style={{ maxHeight: 'none' }}>
        <table className="sinais-ano">
          <thead><tr><th scope="col">Item</th>{linhas.map((l) => <th key={l.ano} scope="col">{l.ano}</th>)}</tr></thead>
          <tbody>{Object.entries(ITENS).map(([k, nome]) => (
            <tr key={k}><th scope="row">{nome}</th>{linhas.map((l) => <td key={l.ano} className={l.itens[k] === '1' ? 'tem' : ''}>{l.itens[k] === '-' ? '·' : SINAL[l.itens[k]]}</td>)}</tr>
          ))}</tbody>
        </table>
      </div>
      <p className="nota">O ponto marca ano em que a pergunta não foi feita ou ficou sem resposta. Quem responde ao censo é a própria escola, e um ano pode trazer engano de preenchimento. {QUEBRA}</p>

      <h2>Todas as escolas</h2>
      <p><label>Item <select className="solto" value={item} onChange={(e) => setItem(e.target.value)}>
        {Object.entries(ITENS).map(([k, nome]) => <option key={k} value={k}>{nome}</option>)}
      </select></label></p>
      <Grafico
        titulo={`Escolas com ${ITENS[item].toLowerCase()}, em % das que responderam`} meta={doc.meta} arquivo={`maues-escolas-${item}-por-ano`}
        nota={`Só escolas em atividade em cada ano. Anos em que mais de 1 em cada 10 não respondeu ficam de fora.${['energia', 'esgoto', 'banheiro'].includes(item) ? ` ${QUEBRA}` : ''}`}
        tabela={{ colunas: ['Ano', 'Têm', 'Responderam', '%'], linhas: serie.map((s) => [s.ano, s.tem, s.total, s.parte]) }}
      >
        <PorAno dados={serie.map((s) => ({ ano: s.ano, [ITENS[item]]: s.parte }))} series={[ITENS[item]]} formato={(v) => `${v}%`} descricao={`Escolas com ${ITENS[item].toLowerCase()} por ano`} />
      </Grafico>
    </>
  )
}
