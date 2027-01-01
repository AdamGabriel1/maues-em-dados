import { lazy, StrictMode, Suspense, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router'
import type { Dados } from './dados.ts'
import Escolas from './Escolas.tsx'
import Fontes from './Fontes.tsx'
import Inicio from './Inicio.tsx'
import Simples from './Simples.tsx'
import Servicos from './Servicos.tsx'
import './estilo.css'

const SemConexao = () => <><h1>Sem conexão</h1><p>Esta página ainda não foi guardada neste aparelho. Conecte-se e recarregue.</p></>
const paginas = {
  Economia: () => import('./Economia.tsx'),
  Saude: () => import('./Saude.tsx'),
  Saneamento: () => import('./Saneamento.tsx'),
  Orcamento: () => import('./Orcamento.tsx'),
  Populacao: () => import('./Populacao.tsx'),
  Rios: () => import('./Rios.tsx'),
  Queimadas: () => import('./Queimadas.tsx'),
  Chuva: () => import('./Chuva.tsx'),
  Guarana: () => import('./Guarana.tsx'),
  Assistencia: () => import('./Assistencia.tsx'),
  Eleicoes: () => import('./Eleicoes.tsx'),
  Infraestrutura: () => import('./Infraestrutura.tsx'),
  Comparar: () => import('./Comparar.tsx'),
  Mudancas: () => import('./Mudancas.tsx'),
  Guia: () => import('./Guia.tsx'),
  Monitor: () => import('./Monitor.tsx'),
  Calendario: () => import('./Calendario.tsx'),
  Aula: () => import('./Aula.tsx'),
  Boletim: () => import('./Boletim.tsx'),
  Dinheiro: () => import('./Dinheiro.tsx'),
  Prazos: () => import('./Prazos.tsx'),
  Metas: () => import('./Metas.tsx'),
  Pedido: () => import('./Pedido.tsx'),
  Cartoes: () => import('./Cartoes.tsx'),
  Mapa: () => import('./Mapa.tsx'),
  Historia: () => import('./Historia.tsx'),
  Votos: () => import('./Votos.tsx'),
  Emendas: () => import('./Emendas.tsx'),
}
const Economia = lazy(() => paginas.Economia().catch(() => ({ default: SemConexao })))
const Saneamento = lazy(() => paginas.Saneamento().catch(() => ({ default: SemConexao })))
const Saude = lazy(() => paginas.Saude().catch(() => ({ default: SemConexao })))
const Chuva = lazy(() => paginas.Chuva().catch(() => ({ default: SemConexao })))
const Guarana = lazy(() => paginas.Guarana().catch(() => ({ default: SemConexao })))
const Orcamento = lazy(() => paginas.Orcamento().catch(() => ({ default: SemConexao })))
const Dinheiro = lazy(() => paginas.Dinheiro().catch(() => ({ default: SemConexao })))
const Prazos = lazy(() => paginas.Prazos().catch(() => ({ default: SemConexao })))
const Metas = lazy(() => paginas.Metas().catch(() => ({ default: SemConexao })))
const Pedido = lazy(() => paginas.Pedido().catch(() => ({ default: SemConexao })))
const Cartoes = lazy(() => paginas.Cartoes().catch(() => ({ default: SemConexao })))
const Mapa = lazy(() => paginas.Mapa().catch(() => ({ default: SemConexao })))
const Historia = lazy(() => paginas.Historia().catch(() => ({ default: SemConexao })))
const Votos = lazy(() => paginas.Votos().catch(() => ({ default: SemConexao })))
const Emendas = lazy(() => paginas.Emendas().catch(() => ({ default: SemConexao })))
const Populacao = lazy(() => paginas.Populacao().catch(() => ({ default: SemConexao })))
const Queimadas = lazy(() => paginas.Queimadas().catch(() => ({ default: SemConexao })))
const Rios = lazy(() => paginas.Rios().catch(() => ({ default: SemConexao })))
const Assistencia = lazy(() => paginas.Assistencia().catch(() => ({ default: SemConexao })))
const Eleicoes = lazy(() => paginas.Eleicoes().catch(() => ({ default: SemConexao })))
const Infraestrutura = lazy(() => paginas.Infraestrutura().catch(() => ({ default: SemConexao })))
const Comparar = lazy(() => paginas.Comparar().catch(() => ({ default: SemConexao })))
const Mudancas = lazy(() => paginas.Mudancas().catch(() => ({ default: SemConexao })))
const Guia = lazy(() => paginas.Guia().catch(() => ({ default: SemConexao })))
const Boletim = lazy(() => paginas.Boletim().catch(() => ({ default: SemConexao })))
const Aula = lazy(() => paginas.Aula().catch(() => ({ default: SemConexao })))
const Calendario = lazy(() => paginas.Calendario().catch(() => ({ default: SemConexao })))
const Monitor = lazy(() => paginas.Monitor().catch(() => ({ default: SemConexao })))

/** O menu tem duas linhas: os temas e, abaixo, as páginas do tema aberto. */
const MENU: [string, Record<string, string>][] = [
  ['Início', { '/': 'Visão geral', '/comparar': 'Comparar', '/mudancas': 'O que mudou', '/metas': 'Metas', '/boletim': 'Boletim', '/cartoes': 'Cartões', '/aula': 'Sala de aula', '/guia': 'Guia' }],
  ['Pessoas', { '/populacao': 'População', '/escolas': 'Escolas', '/historia': 'Escola por escola', '/saude': 'Saúde', '/assistencia': 'Assistência', '/mapa': 'Mapa' }],
  ['Economia', { '/economia': 'Economia', '/orcamento': 'Orçamento', '/dinheiro': 'Cadê o dinheiro', '/emendas': 'Emendas', '/guarana': 'Guaraná' }],
  ['Cidade', { '/prazos': 'Prazos', '/pedido': 'Pergunte', '/saneamento': 'Saneamento', '/infraestrutura': 'Luz e internet', '/eleicoes': 'Eleições', '/votos': 'Votos por lugar', '/servicos': 'Telefones' }],
  ['Ambiente', { '/rios': 'Rios', '/chuva': 'Chuva', '/queimadas': 'Queimadas', '/calendario': 'Calendário' }],
  ['Fontes', { '/fontes': 'Fontes', '/monitor': 'Monitor' }],
]
const PAGINAS: Record<string, string> = Object.assign({}, ...MENU.map(([, paginas]) => paginas))

async function carregar(): Promise<Dados> {
  const ler = async (nome: string) => {
    const r = await fetch(`${import.meta.env.BASE_URL}data/${nome}.json`)
    if (!r.ok) throw new Error(`${nome}: ${r.status}`)
    return r.json()
  }
  const [escolas, serie, populacao, orcamento, rio, queimadas, chuva, guarana, servicos, nascimentos, saneamento, economia, ideb, mortalidade, vacinacao, saude_rede, emprego, assistencia, eleicoes, energia, seguranca, infraestrutura, vizinhos, caged, monitor, repasses, compras, locais] = await Promise.all(['escolas', 'escolas-serie', 'populacao', 'orcamento', 'rio', 'queimadas', 'chuva', 'guarana', 'servicos', 'nascimentos', 'saneamento', 'economia', 'ideb', 'mortalidade', 'vacinacao', 'saude_rede', 'emprego', 'assistencia', 'eleicoes', 'energia', 'seguranca', 'infraestrutura', 'vizinhos', 'caged', 'monitor', 'repasses', 'compras', 'locais'].map(ler))
  return { escolas, serie, populacao, orcamento, rio, queimadas, chuva, guarana, servicos, nascimentos, saneamento, economia, ideb, mortalidade, vacinacao, saude_rede, emprego, assistencia, eleicoes, energia, seguranca, infraestrutura, vizinhos, caged, monitor, repasses, compras, locais }
}

function Site() {
  const [dados, setDados] = useState<Dados>()
  const [erro, setErro] = useState(false)
  const { pathname } = useLocation()
  const conteudo = useRef<HTMLElement>(null)
  const primeira = useRef(pathname)
  const atual = MENU.find(([, paginas]) => pathname in paginas) ?? MENU[0]

  const buscar = () => {
    setErro(false)
    carregar().then(setDados, () => setErro(true))
  }
  useEffect(buscar, [])

  // No celular o menu rola na horizontal: a página atual precisa aparecer.
  useEffect(() => {
    for (const a of document.querySelectorAll('nav a.active')) a.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [pathname])

  useEffect(() => {
    document.title = `${PAGINAS[pathname] ?? 'Página não encontrada'} | Maués em Dados`
    if (primeira.current === pathname) return
    primeira.current = ''
    scrollTo(0, 0)
    conteudo.current?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <>
      <button type="button" className="pular" onClick={() => conteudo.current?.focus()}>Ir para o conteúdo</button>
      <header>
        <div className="faixa">
          <NavLink to="/" className="marca">
            <img src={`${import.meta.env.BASE_URL}icone.svg`} alt="" width="30" height="30" />
            Maués em Dados
          </NavLink>
          <nav aria-label="Temas" className="temas">
            {MENU.map(([tema, paginas]) => (
              <Link key={tema} to={Object.keys(paginas)[0]} className={tema === atual[0] ? 'active' : ''} aria-current={tema === atual[0] ? 'true' : undefined}>{tema}</Link>
            ))}
          </nav>
          {Object.keys(atual[1]).length > 1 && (
            <nav aria-label={`Páginas de ${atual[0]}`} className="paginas">
              {Object.entries(atual[1]).map(([rota, nome]) => <NavLink key={rota} to={rota} end>{nome}</NavLink>)}
            </nav>
          )}
        </div>
      </header>
      <main ref={conteudo} tabIndex={-1}>
        {erro ? (
          <div role="alert">
            <h1>Não foi possível carregar os dados</h1>
            <p>Verifique sua conexão e tente de novo.</p>
            <button type="button" onClick={buscar}>Tentar de novo</button>
          </div>
        ) : !dados ? (
          <p className="espera" role="status">Carregando dados…</p>
        ) : (
          <Suspense fallback={<p className="espera" role="status">Carregando…</p>}>
          <Simples rota={pathname} />
          <Routes>
            <Route path="/" element={<Inicio {...dados} />} />
            <Route path="/escolas" element={<Escolas {...dados} />} />
            <Route path="/saude" element={<Saude {...dados} />} />
            <Route path="/economia" element={<Economia {...dados} />} />
            <Route path="/saneamento" element={<Saneamento {...dados} />} />
            <Route path="/populacao" element={<Populacao {...dados} />} />
            <Route path="/orcamento" element={<Orcamento {...dados} />} />
            <Route path="/dinheiro" element={<Dinheiro {...dados} />} />
            <Route path="/prazos" element={<Prazos />} />
            <Route path="/metas" element={<Metas {...dados} />} />
            <Route path="/pedido" element={<Pedido {...dados} />} />
            <Route path="/cartoes" element={<Cartoes {...dados} />} />
            <Route path="/mapa" element={<Mapa {...dados} />} />
            <Route path="/historia" element={<Historia />} />
            <Route path="/votos" element={<Votos {...dados} />} />
            <Route path="/emendas" element={<Emendas />} />
            <Route path="/rios" element={<Rios {...dados} />} />
            <Route path="/queimadas" element={<Queimadas {...dados} />} />
            <Route path="/chuva" element={<Chuva {...dados} />} />
            <Route path="/guarana" element={<Guarana {...dados} />} />
            <Route path="/assistencia" element={<Assistencia {...dados} />} />
            <Route path="/eleicoes" element={<Eleicoes {...dados} />} />
            <Route path="/infraestrutura" element={<Infraestrutura {...dados} />} />
            <Route path="/comparar" element={<Comparar {...dados} />} />
            <Route path="/mudancas" element={<Mudancas {...dados} />} />
            <Route path="/guia" element={<Guia />} />
            <Route path="/monitor" element={<Monitor {...dados} />} />
            <Route path="/calendario" element={<Calendario {...dados} />} />
            <Route path="/aula" element={<Aula {...dados} />} />
            <Route path="/boletim" element={<Boletim {...dados} />} />
            <Route path="/servicos" element={<Servicos {...dados} />} />
            <Route path="/fontes" element={<Fontes {...dados} />} />
            <Route path="*" element={<><h1>Página não encontrada</h1><p>Use o menu para escolher outra página.</p></>} />
          </Routes>
          </Suspense>
        )}
      </main>
      <footer>
        <p>Projeto independente, feito com dados públicos. Não é um site da Prefeitura de Maués.</p>
      </footer>
    </>
  )
}

/** Depois da primeira visita, o site abre sem internet (veja public/sw.js). */
async function guardarParaDepois() {
  await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
  const { active } = await navigator.serviceWorker.ready
  // Quem pediu economia de dados só guarda as páginas que visitar.
  const conexao = (navigator as { connection?: { saveData?: boolean } }).connection
  if (!conexao?.saveData) await Promise.allSettled([...Object.values(paginas).map((p) => p()), import('./Historico.tsx'), import('./Ideb.tsx')])
  const baixados = performance.getEntriesByType('resource').map((r) => r.name).filter((u) => u.startsWith(location.origin))
  // `completo`: a lista tem todos os arquivos desta versão, então os de versões antigas podem sair.
  active?.postMessage({ urls: [location.pathname, ...baixados], completo: !conexao?.saveData })
}
if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => guardarParaDepois().catch(() => {}))

createRoot(document.getElementById('root')!).render(
  <StrictMode><HashRouter><Site /></HashRouter></StrictMode>,
)
