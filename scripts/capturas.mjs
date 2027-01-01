// Gera imagens prontas para redes sociais a partir das páginas do site. Não instala nada: usa o navegador do computador.
//
//   npm run build && npm run capturas                         as páginas principais e um cartão por assunto
//   npm run capturas -- /mapa /metas                          só estas páginas
//   npm run capturas -- https://adamgabriel1.github.io/amazonas-em-dados/rios.html
//
// Para cada página: uma imagem 1080x1350 do começo dela e uma por gráfico. Ficam em capturas/, fora do repositório.
// Se o navegador não for encontrado, informe o caminho: NAVEGADOR=/usr/bin/chromium npm run capturas
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const RAIZ = fileURLToPath(new URL('..', import.meta.url))
const SAIDA = join(RAIZ, 'capturas')
const PADRAO = ['/', '/metas', '/mapa', '/historia', '/orcamento', '/dinheiro', '/emendas', '/rios', '/votos', '/cartoes']
const NAVEGADORES = ['/usr/bin/google-chrome-stable', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/brave', '/opt/brave-bin/brave',
  '/usr/bin/microsoft-edge', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe']
const [LARGURA, ALTURA, ESCALA] = [540, 675, 2]
const espera = (ms) => new Promise((r) => setTimeout(r, ms))

/** Nome de arquivo a partir do endereço: sem acento, sem barra. */
export function nomeDe(alvo) {
  const limpo = alvo.replace(/^https?:\/\//, '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\.html\b/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return limpo || 'inicio'
}

/** Página do site (começa com /) ou endereço completo. */
export function enderecoDe(alvo, base) {
  if (/^https?:\/\//.test(alvo)) return alvo
  if (alvo.startsWith('/')) return `${base}#${alvo}`
  throw new Error(`"${alvo}" não é uma página: comece com / ou https://`)
}

async function ateQue(teste, mensagem, limite = 20000) {
  for (const fim = Date.now() + limite; Date.now() < fim; await espera(150)) if (await teste()) return
  throw new Error(mensagem)
}

async function servir() {
  if (!existsSync(join(RAIZ, 'dist/index.html'))) throw new Error('falta a pasta dist: rode antes npm run build')
  const processo = spawn(process.execPath, [join(RAIZ, 'node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', '4199'], { cwd: RAIZ })
  let texto = ''
  processo.stdout.on('data', (d) => { texto += d })
  const achar = () => texto.replace(/\x1b\[[0-9;]*m/g, '').match(/http:\/\/127\.0\.0\.1:\d+\/\S*/)?.[0]
  try { await ateQue(achar, 'o servidor local não abriu') } catch (erro) { processo.kill(); throw erro }
  return { processo, base: achar() }
}

async function abrirNavegador() {
  const caminho = process.env.NAVEGADOR ?? NAVEGADORES.find(existsSync)
  if (!caminho) throw new Error('não achei um navegador: informe em NAVEGADOR o caminho do Chrome, Chromium, Brave ou Edge')
  const perfil = mkdtempSync(join(tmpdir(), 'capturas-'))
  const processo = spawn(caminho, ['--headless', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' })
  const fechar = async () => {
    processo.kill()
    await Promise.race([new Promise((r) => processo.once('exit', r)), espera(3000)])
    rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
  try {
    const arquivo = join(perfil, 'DevToolsActivePort')
    await ateQue(() => existsSync(arquivo) && readFileSync(arquivo, 'utf8').includes('\n'), 'o navegador não abriu')
    const porta = readFileSync(arquivo, 'utf8').split('\n')[0]
    let aba
    await ateQue(async () => { aba = (await (await fetch(`http://127.0.0.1:${porta}/json`)).json()).find((a) => a.type === 'page'); return aba }, 'o navegador não abriu uma aba')
    const ws = new WebSocket(aba.webSocketDebuggerUrl)
    await new Promise((ok, ruim) => { ws.onopen = ok; ws.onerror = () => ruim(new Error('sem ligação com o navegador')) })
    const pendentes = new Map()
    let id = 0
    ws.onmessage = ({ data }) => { const d = JSON.parse(data); pendentes.get(d.id)?.(d); pendentes.delete(d.id) }
    const comando = (method, params = {}) => new Promise((ok, ruim) => {
      pendentes.set(++id, (d) => (d.error ? ruim(new Error(`${method}: ${d.error.message}`)) : ok(d.result)))
      ws.send(JSON.stringify({ id, method, params }))
    })
    const avaliar = async (expression) => (await comando('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value
    return { comando, avaliar, fechar }
  } catch (erro) { await fechar(); throw erro }
}

async function capturar({ comando, avaliar }, endereco, nome) {
  const tela = (altura) => comando('Emulation.setDeviceMetricsOverride', { width: LARGURA, height: altura, deviceScaleFactor: ESCALA, mobile: true })
  const foto = async (arquivo, clip) => {
    const { data } = await comando('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: 1 } })
    writeFileSync(join(SAIDA, `${arquivo}.png`), Buffer.from(data, 'base64'))
    console.log(`capturas/${arquivo}.png`)
  }
  await tela(ALTURA)
  await comando('Page.navigate', { url: 'about:blank' })
  await comando('Page.navigate', { url: endereco })
  await ateQue(() => avaliar('!!document.querySelector("main h1, h1") && !document.querySelector(".espera") && document.readyState === "complete"'), `${endereco} não carregou`)
  // Botões e links de ajuda não servem numa imagem.
  await avaliar(`document.head.append(Object.assign(document.createElement('style'), { textContent: '.acoes, .simples, .botoes, .controles button { display: none !important; }' }))`)
  await espera(600)
  // O começo da página, sem o menu: título, frase principal e o que vier a seguir.
  const topo = await avaliar('(document.querySelector("main h1") ?? document.querySelector("h1")).getBoundingClientRect().top + scrollY - 16')
  const inteira = await avaliar('document.documentElement.scrollHeight')
  // A janela precisa ser alta: gráfico fora da tela sai em branco. 12000 é o que os navegadores aguentam com folga.
  await tela(Math.min(Math.max(inteira, ALTURA), 12000))
  await espera(900)
  await foto(nome, { x: 0, y: topo, width: LARGURA, height: ALTURA })
  const caixas = await avaliar(`[...document.querySelectorAll('figure.grafico')].map((f) => { const r = f.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height } })`)
  for (const [i, caixa] of caixas.entries()) if (caixa.y + caixa.height <= 12000) await foto(`${nome}-grafico-${i + 1}`, caixa)
}

async function cartoes({ avaliar }) {
  const lista = await avaliar(`(async () => {
    const s = document.querySelector('main select'), saida = []
    for (const o of [...s.options]) {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, o.value)
      s.dispatchEvent(new Event('change', { bubbles: true }))
      await new Promise((r) => setTimeout(r, 120))
      saida.push([o.value, document.querySelector('.cartao-imagem').toDataURL('image/png')])
    }
    return saida
  })()`)
  for (const [id, dados] of lista) {
    writeFileSync(join(SAIDA, `cartao-${nomeDe(id)}.png`), Buffer.from(dados.split(',')[1], 'base64'))
    console.log(`capturas/cartao-${nomeDe(id)}.png`)
  }
}

async function main(alvos) {
  const local = alvos.some((a) => !/^https?:\/\//.test(a))
  const servidor = local ? await servir() : null
  let navegador
  const falhas = []
  try {
    navegador = await abrirNavegador()
    mkdirSync(SAIDA, { recursive: true })
    for (const alvo of alvos) {
      try {
        await capturar(navegador, enderecoDe(alvo, servidor?.base), nomeDe(alvo))
        if (alvo === '/cartoes') await cartoes(navegador)
      } catch (erro) { falhas.push(alvo); console.error(`ERRO em ${alvo}: ${erro.message}`) }
    }
  } finally {
    await navegador?.fechar()
    servidor?.processo.kill()
  }
  if (falhas.length) throw new Error(`falharam: ${falhas.join(', ')}`)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2).length ? process.argv.slice(2) : PADRAO).catch((erro) => { console.error(`ERRO: ${erro.message}`); process.exitCode = 1 })
}
