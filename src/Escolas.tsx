import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ETAPAS, filtrar, filtrosDaUrl, INFRA, numero, porcento, soma, type Dados, type Etapa, type Filtros, type Infra, type Tabela } from './dados.ts'
import { BaixarCsv, Barras, Fonte, Grafico } from './Grafico.tsx'

const Historico = lazy(() => import('./Historico.tsx'))
const Ideb = lazy(() => import('./Ideb.tsx'))
const etapas = Object.entries(ETAPAS) as [Etapa, string][]
const infra = Object.entries(INFRA) as [Infra, string][]
const simNao = (v: boolean) => (v ? 'Sim' : 'Não')
const PAGINA = 30

/** Só baixa a biblioteca de gráficos (cerca de 120 kB) quando a pessoa rola até ela. */
function AoChegarPerto({ children }: { children: ReactNode }) {
  const alvo = useRef<HTMLDivElement>(null)
  const [perto, setPerto] = useState(false)
  useEffect(() => {
    const observador = new IntersectionObserver(([e]) => e.isIntersecting && setPerto(true), { rootMargin: '400px' })
    observador.observe(alvo.current!)
    return () => observador.disconnect()
  }, [])
  return <div ref={alvo} style={{ minHeight: 400 }}>{perto && children}</div>
}

export default function Escolas({ escolas, serie, ideb, vizinhos }: Dados) {
  const [params, setParams] = useSearchParams()
  const filtros = useMemo(() => filtrosDaUrl(params), [params])
  const ordem = params.get('ordem') ?? 'matriculas'
  const [copiado, setCopiado] = useState(false)
  const [limite, setLimite] = useState(PAGINA)
  const { meta } = escolas

  const lista = useMemo(() => {
    const r = filtrar(escolas.dados, filtros)
    return ordem === 'nome' ? r : r.sort((a, b) => b.matriculas - a.matriculas)
  }, [escolas, filtros, ordem])

  function mudar(campo: keyof Filtros | 'ordem', valor: string) {
    setParams((atual) => {
      const novo = new URLSearchParams(atual)
      if (valor) novo.set(campo, valor)
      else novo.delete(campo)
      return novo
    }, { replace: true })
    setLimite(PAGINA)
    setCopiado(false)
  }
  const copiarLink = () => navigator.clipboard.writeText(location.href).then(() => setCopiado(true), () => {})
  const seletor = (campo: keyof Filtros, rotulo: string, opcoes: [string, string][]) => (
    <label>
      {rotulo}
      <select value={filtros[campo]} onChange={(e) => mudar(campo, e.target.value)}>
        <option value="">Todas</option>
        {opcoes.map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
      </select>
    </label>
  )

  const total = soma(lista.map((e) => e.matriculas))
  const porEtapa = etapas.map(([k, nome]) => ({ nome, valor: soma(lista.map((e) => e.etapas[k])) }))
  const demais = total - soma(porEtapa.map((e) => e.valor))
  if (demais) porEtapa.push({ nome: 'Demais matrículas', valor: demais })
  const estrutura = infra.map(([k, nome]) => ({ nome, valor: lista.filter((e) => e.infra[k]).length }))
  const tabelaLista: Tabela = {
    colunas: ['Código INEP', 'Escola', 'Rede', 'Zona', 'Terra indígena', 'Matrículas', ...etapas.map((e) => e[1]), ...infra.map((i) => i[1])],
    linhas: lista.map((e) => [
      e.codigo, e.nome, e.rede, e.zona, simNao(e.terra_indigena), e.matriculas,
      ...etapas.map(([k]) => e.etapas[k]), ...infra.map(([k]) => simNao(e.infra[k])),
    ]),
  }

  return (
    <>
      <h1>Escolas</h1>
      <p className="abertura">
        Escolas em atividade em Maués, de todas as redes, segundo o Censo Escolar.
      </p>

      <h2>Escolas em {meta.ano_referencia}</h2>
      <form className="filtros" role="search" onSubmit={(e) => e.preventDefault()}>
        <label className="busca">
          Nome da escola
          <input type="search" value={filtros.busca} onChange={(e) => mudar('busca', e.target.value)} />
        </label>
        {seletor('rede', 'Rede', ['Municipal', 'Estadual', 'Federal', 'Privada'].map((r) => [r, r]))}
        {seletor('zona', 'Localização', [['Urbana', 'Zona urbana'], ['Rural', 'Zona rural'], ['indigena', 'Terra indígena']])}
        {seletor('etapa', 'Etapa', etapas)}
        {seletor('internet', 'Internet', [['sim', 'Com internet'], ['nao', 'Sem internet']])}
      </form>
      <div className="resultado">
        <p role="status">
          <strong>{numero(lista.length)}</strong> {lista.length === 1 ? 'escola' : 'escolas'} e{' '}
          <strong>{numero(total)}</strong> {total === 1 ? 'matrícula' : 'matrículas'}
        </p>
        {Object.values(filtros).some(Boolean) && (
          <div className="botoes">
            <button type="button" onClick={copiarLink}>{copiado ? 'Link copiado' : 'Copiar link da busca'}</button>
            <button type="button" onClick={() => setParams({}, { replace: true })}>Limpar filtros</button>
          </div>
        )}
      </div>

      {lista.length === 0 ? (
        <p className="vazio">Nenhuma escola atende a esses filtros. Tente outra combinação ou limpe os filtros.</p>
      ) : (
        <>
          <div className="dupla">
            <Grafico
              titulo="Matrículas por etapa"
              meta={meta}
              arquivo="maues-matriculas-por-etapa"
              nota="“Demais matrículas” é a diferença entre o total informado e as quatro etapas."
              tabela={{ colunas: ['Etapa', 'Matrículas'], linhas: porEtapa.map((e) => [e.nome, e.valor]) }}
            >
              <Barras itens={porEtapa} />
            </Grafico>
            <Grafico
              titulo={`O que as escolas têm (de ${numero(lista.length)})`}
              meta={meta}
              arquivo="maues-estrutura-das-escolas"
              nota="Informação declarada pelas próprias escolas ao censo."
              tabela={{
                colunas: ['Estrutura', 'Têm', 'Não têm'],
                linhas: estrutura.map((e) => [e.nome, e.valor, lista.length - e.valor]),
              }}
            >
              <Barras itens={estrutura} total={lista.length} />
            </Grafico>
          </div>

          <div className="cabeca-lista">
            <h3>Lista de escolas</h3>
            <label>
              Ordenar por
              <select value={ordem} onChange={(e) => mudar('ordem', e.target.value)}>
                <option value="matriculas">Mais matrículas</option>
                <option value="nome">Nome</option>
              </select>
            </label>
            <BaixarCsv tabela={tabelaLista} meta={meta} arquivo={`maues-escolas-${meta.ano_referencia}`} />
          </div>
          <ul className="escolas">
            {lista.slice(0, limite).map((e) => (
              <li key={e.codigo}>
                <details>
                  <summary>
                    <span className="nome">{e.nome}</span>
                    <span className="quantas">{numero(e.matriculas)} <small>matrículas</small></span>
                    <span className="onde">{e.rede}, zona {e.zona.toLowerCase()}{e.terra_indigena && ', terra indígena'}</span>
                  </summary>
                  <dl>
                    {etapas.filter(([k]) => e.etapas[k]).map(([k, nome]) => <div key={k}><dt>{nome}</dt><dd>{numero(e.etapas[k])}</dd></div>)}
                    {infra.map(([k, nome]) => <div key={k}><dt>{nome}</dt><dd>{simNao(e.infra[k])}</dd></div>)}
                    <div><dt>Código INEP</dt><dd>{e.codigo}</dd></div>
                  </dl>
                  <p><Link to={`/historia?codigo=${e.codigo}`} aria-label={`Ver a história de ${e.nome}`}>Ver ano a ano</Link></p>
                </details>
              </li>
            ))}
          </ul>
          {lista.length > limite && (
            <button type="button" className="mais" onClick={() => setLimite(lista.length)}>
              Mostrar as outras {numero(lista.length - limite)} escolas
            </button>
          )}
          <Fonte meta={meta} />
        </>
      )}

      <h2>Maués e os vizinhos</h2>
      <Grafico
        titulo={`Escolas em ${vizinhos.meta.ano_referencia}`} meta={vizinhos.meta} arquivo="comparacao-escolas"
        nota="Escolas em atividade, de todas as redes. Não muda com os filtros."
        tabela={{
          colunas: ['Município', 'Escolas', 'Matrículas', 'Com internet', 'Na zona rural'],
          linhas: vizinhos.municipios.map((m) => [m.nome, m.escolas, m.matriculas, m.com_internet, m.rurais]),
        }}
      >
        <p>Parte das escolas com internet:</p>
        <Barras itens={vizinhos.municipios.map((m) => ({ nome: m.nome, valor: porcento(m.com_internet, m.escolas) }))} total={100} formato={(v) => `${v}%`} />
      </Grafico>

      <h2>Qualidade do ensino (IDEB)</h2>
      <p>
        O IDEB junta a aprovação dos alunos com as notas em português e matemática, de 0 a 10. Sai a cada dois anos. Não muda com os
        filtros.
      </p>
      <AoChegarPerto>
        <Suspense fallback={<p className="espera">Carregando gráficos…</p>}>
          <Ideb ideb={ideb} />
        </Suspense>
      </AoChegarPerto>

      <h2>Desde {serie.dados[0].ano}</h2>
      <p>Estes gráficos mostram todas as escolas ativas e não mudam com os filtros.</p>
      <AoChegarPerto>
        <Suspense fallback={<p className="espera">Carregando gráficos…</p>}>
          <Historico serie={serie} />
        </Suspense>
      </AoChegarPerto>
    </>
  )
}
