// Dados e páginas: rede primeiro, cópia guardada quando não há conexão.
// Arquivos de /assets/ têm o conteúdo no nome e nunca mudam: cópia primeiro.
const CACHE = 'maues-em-dados-1'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

async function guardar(pedido) {
  const resposta = await fetch(pedido)
  if (resposta.ok) (await caches.open(CACHE)).put(pedido, resposta.clone())
  return resposta
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  const copia = () => caches.match(e.request, { ignoreVary: true })
  e.respondWith(url.pathname.includes('/assets/')
    ? copia().then((c) => c ?? guardar(e.request))
    : guardar(e.request).catch(async (erro) => (await copia()) ?? Promise.reject(erro)))
})

// A primeira visita carrega antes de este arquivo assumir: a página manda a lista do que já baixou.
self.addEventListener('message', (e) => e.waitUntil(atualizar(e.data)))

async function atualizar({ urls, completo }) {
  const c = await caches.open(CACHE)
  const resultados = await Promise.allSettled(urls.map(async (u) => (await c.match(u)) ?? c.add(u)))
  // Cada publicação muda o nome dos arquivos de /assets/: sem limpar, o aparelho guardaria todas as versões.
  if (!completo || resultados.some((r) => r.status === 'rejected')) return
  const atuais = new Set(urls.map((u) => new URL(u, location.origin).href))
  for (const pedido of await c.keys()) {
    if (pedido.url.includes('/assets/') && !atuais.has(pedido.url)) await c.delete(pedido)
  }
}
