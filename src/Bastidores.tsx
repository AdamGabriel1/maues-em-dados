import { useEffect, useState } from 'react'
import { data } from './dados.ts'
import { duracao, resumirColetas, resumirExecucoes, type Execucao, type Partes } from './bastidores.ts'
import { ComJson } from './usarJson.tsx'

const DONO = 'AdamGabriel1'
const REPOSITORIOS = ['maues-em-dados', 'amazonas-em-dados', 'painel-da-cidade']

export function Coletas() {
  return (
    <>
      <h2>Tempo das coletas</h2>
      <p>Quanto cada coleta demorou e se deu certo, das mais demoradas para as mais rápidas. São guardadas as 12 últimas de cada uma.</p>
      <ComJson<{ partes: Partes }> nome="coletas">{({ partes }) => (
        <div className="rolagem" tabIndex={0} role="region" aria-label="Tabela: tempo das coletas" style={{ maxHeight: 'none' }}>
          <table>
            <thead><tr><th scope="col">Coleta</th><th scope="col">Última</th><th scope="col">Resultado</th><th scope="col">Duração</th><th scope="col">Duração comum</th><th scope="col">Falhas</th></tr></thead>
            <tbody>{resumirColetas(partes).map((c) => (
              <tr key={c.nome}>
                <th scope="row">{c.nome}</th><td>{data(c.dia)}</td><td>{c.ok ? 'Deu certo' : <strong className="antigo">Falhou</strong>}</td>
                <td>{duracao(c.segundos)}</td><td>{c.comum === null ? '-' : duracao(c.comum)}</td><td>{c.falhas} de {c.vezes}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}</ComJson>
    </>
  )
}

/** Consulta o GitHub na hora: se a publicação falhar, um arquivo gerado por ela não contaria. */
export function Execucoes() {
  const [lista, setLista] = useState<{ repositorio: string; execucoes: Execucao[] | null }[]>()
  useEffect(() => {
    let atual = true
    Promise.all(REPOSITORIOS.map(async (repositorio) => {
      const execucoes = await fetch(`https://api.github.com/repos/${DONO}/${repositorio}/actions/runs?per_page=50`)
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then((d) => d.workflow_runs as Execucao[], () => null)
      return { repositorio, execucoes }
    })).then((l) => { if (atual) setLista(l) })
    return () => { atual = false }
  }, [])
  return (
    <>
      <h2>Execuções no GitHub</h2>
      <p>A última execução de cada tarefa automática dos três projetos, consultada agora.</p>
      {!lista && <p role="status">Consultando o GitHub…</p>}
      {lista?.map(({ repositorio, execucoes }) => (
        <section key={repositorio}>
          <h3 style={{ marginTop: '1.25rem' }}>{repositorio}</h3>
          {!execucoes ? <p>Não foi possível consultar agora. <a href={`https://github.com/${DONO}/${repositorio}/actions`}>Ver no GitHub</a></p> : (
            <div className="rolagem" tabIndex={0} role="region" aria-label={`Tabela: execuções de ${repositorio}`} style={{ maxHeight: 'none' }}>
              <table>
                <thead><tr><th scope="col">Tarefa</th><th scope="col">Última</th><th scope="col">Resultado</th><th scope="col">Duração</th><th scope="col">Falhas</th></tr></thead>
                <tbody>{resumirExecucoes(execucoes).map((e) => (
                  <tr key={e.nome}>
                    <th scope="row"><a href={e.url}>{e.nome}</a></th><td>{data(e.dia)}</td>
                    <td>{e.resultado === 'Falhou' ? <strong className="antigo">Falhou</strong> : e.resultado}</td><td>{duracao(e.segundos)}</td><td>{e.falhas} de {e.vezes}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>
      ))}
    </>
  )
}
