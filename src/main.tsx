import { lazy, StrictMode, Suspense, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router'
import type { Dados } from './dados.ts'
import Escolas from './Escolas.tsx'
import Fontes from './Fontes.tsx'
import Inicio from './Inicio.tsx'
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
}
const Economia = lazy(() => paginas.Economia().catch(() => ({ default: SemConexao })))
const Saneamento = lazy(() => paginas.Saneamento().catch(() => ({ default: SemConexao })))
const Saude = lazy(() => paginas.Saude().catch(() => ({ default: SemConexao })))
const Chuva = lazy(() => paginas.Chuva().catch(() => ({ default: SemConexao })))
const Guarana = lazy(() => paginas.Guarana().catch(() => ({ default: SemConexao })))
const Orcamento = lazy(() => paginas.Orcamento().catch(() => ({ default: SemConexao })))
const Populacao = lazy(() => paginas.Populacao().catch(() => ({ default: SemConexao })))
const Queimadas = lazy(() => paginas.Queimadas().catch(() => ({ default: SemConexao })))
const Rios = lazy(() => paginas.Rios().catch(() => ({ default: SemConexao })))

const PAGINAS: Record<string, string> = { '/': 'Visão geral', '/escolas': 'Escolas', '/populacao': 'População', '/saude': 'Saúde', '/economia': 'Economia', '/orcamento': 'Orçamento', '/saneamento': 'Saneamento', '/rios': 'Rios', '/chuva': 'Chuva', '/queimadas': 'Queimadas', '/guarana': 'Guaraná', '/servicos': 'Telefones', '/fontes': 'Fontes' }

async function carregar(): Promise<Dados> {
  const ler = async (nome: string) => {
    const r = await fetch(`${import.meta.env.BASE_URL}data/${nome}.json`)
    if (!r.ok) throw new Error(`${nome}: ${r.status}`)
    return r.json()
  }
  const [escolas, serie, populacao, orcamento, rio, queimadas, chuva, guarana, servicos, nascimentos, saneamento, economia, ideb, mortalidade, vacinacao] = await Promise.all(['escolas', 'escolas-serie', 'populacao', 'orcamento', 'rio', 'queimadas', 'chuva', 'guarana', 'servicos', 'nascimentos', 'saneamento', 'economia', 'ideb', 'mortalidade', 'vacinacao'].map(ler))
  return { escolas, serie, populacao, orcamento, rio, queimadas, chuva, guarana, servicos, nascimentos, saneamento, economia, ideb, mortalidade, vacinacao }
}

function Site() {
  const [dados, setDados] = useState<Dados>()
  const [erro, setErro] = useState(false)
  const { pathname } = useLocation()
  const conteudo = useRef<HTMLElement>(null)
  const primeira = useRef(pathname)

  const buscar = () => {
    setErro(false)
    carregar().then(setDados, () => setErro(true))
  }
  useEffect(buscar, [])

  // No celular o menu rola na horizontal: a página atual precisa aparecer.
  useEffect(() => {
    document.querySelector('nav a.active')?.scrollIntoView({ block: 'nearest', inline: 'center' })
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
          <nav aria-label="Páginas">
            {Object.entries(PAGINAS).map(([rota, nome]) => <NavLink key={rota} to={rota} end>{nome}</NavLink>)}
          </nav>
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
          <Routes>
            <Route path="/" element={<Inicio {...dados} />} />
            <Route path="/escolas" element={<Escolas {...dados} />} />
            <Route path="/saude" element={<Saude {...dados} />} />
            <Route path="/economia" element={<Economia {...dados} />} />
            <Route path="/saneamento" element={<Saneamento {...dados} />} />
            <Route path="/populacao" element={<Populacao {...dados} />} />
            <Route path="/orcamento" element={<Orcamento {...dados} />} />
            <Route path="/rios" element={<Rios {...dados} />} />
            <Route path="/queimadas" element={<Queimadas {...dados} />} />
            <Route path="/chuva" element={<Chuva {...dados} />} />
            <Route path="/guarana" element={<Guarana {...dados} />} />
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
