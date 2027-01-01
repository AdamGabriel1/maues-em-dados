import { useState } from 'react'
import { Link } from 'react-router'
import { decimal, numero, type Dados, type Eleicao } from './dados.ts'
import { Barras, Grafico } from './Grafico.tsx'
import { PorAno } from './graficos.tsx'

/** O cargo principal de cada eleição, no primeiro turno: o que dá para comparar ao longo dos anos. */
const principal = (e: Eleicao) =>
  e.comparecimento.find((c) => c.turno === 1 && c.cargo === (e.ano % 4 === 0 ? 'Prefeito' : 'Presidente'))!
const parte = (v: number, total: number) => Math.round((1000 * v) / total) / 10

export default function Eleicoes({ eleicoes }: Dados) {
  const { meta, eleicoes: lista } = eleicoes
  const comPrincipal = lista.filter(principal)
  const ultima = comPrincipal.at(-1)!
  const municipais = lista.filter((e) => e.prefeito.length)
  const [ano, setAno] = useState(municipais.at(-1)!.ano)
  const votos = municipais.find((e) => e.ano === ano)!.prefeito
  const turno = Math.max(...votos.map((v) => v.turno))
  const doTurno = votos.filter((v) => v.turno === turno)
  return (
    <>
      <h1>Eleições</h1>
      <p className="abertura">
        Em {ultima.ano}, Maués tinha {numero(principal(ultima).aptos)} eleitores, e {decimal(parte(principal(ultima).abstencoes, principal(ultima).aptos))}% não
        compareceram no primeiro turno.
      </p>
      <h2 className="so-leitor">Gráficos</h2>
      <Grafico
        titulo="Abstenção no primeiro turno, em % dos eleitores" meta={meta} arquivo="maues-abstencao"
        nota="Eleição municipal (prefeito) e geral (presidente) se alternam, e a abstenção costuma ser diferente nas duas."
        tabela={{
          colunas: ['Ano', 'Eleitores', 'Compareceram', 'Abstenções', 'Brancos', 'Nulos'],
          linhas: comPrincipal.map((e) => {
            const c = principal(e)
            return [String(e.ano), c.aptos, c.comparecimento, c.abstencoes, c.brancos, c.nulos]
          }),
        }}
      >
        <PorAno
          dados={comPrincipal.map((e) => ({ ano: String(e.ano), Abstenção: parte(principal(e).abstencoes, principal(e).aptos) }))}
          series={['Abstenção']} descricao="Abstenção por eleição" formato={(v) => `${v}%`} barras
        />
      </Grafico>

      <h2>Prefeito</h2>
      <p><Link to="/votos">Ver os votos em cada local de votação</Link></p>
      <p>
        <label>Eleição <select className="solto" value={ano} onChange={(e) => setAno(Number(e.target.value))}>
          {municipais.toReversed().map((e) => <option key={e.ano}>{e.ano}</option>)}
        </select></label>
      </p>
      <Grafico
        titulo={`Votos para prefeito em ${ano}`} meta={meta} arquivo={`maues-prefeito-${ano}`}
        nota={`${turno}º turno. Resultado da urna: decisões posteriores da Justiça Eleitoral podem não aparecer aqui.`}
        tabela={{ colunas: ['Candidatura', 'Partido', 'Turno', 'Votos', 'Situação'], linhas: votos.map((v) => [v.nome, v.partido, v.turno, v.votos, v.eleito ? 'Eleita' : 'Não eleita']) }}
      >
        <Barras itens={doTurno.map((v) => ({ nome: `${v.nome} (${v.partido})${v.eleito ? ', eleita' : ''}`, valor: v.votos }))} />
      </Grafico>
    </>
  )
}
