import { useEffect, useState, type ReactNode } from 'react'

const guardados = new Map<string, Promise<unknown>>()

function buscar<T>(nome: string) {
  if (!guardados.has(nome)) {
    const pedido = fetch(`${import.meta.env.BASE_URL}data/${nome}.json`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${nome}: ${r.status}`))))
    pedido.catch(() => guardados.delete(nome)) // para a próxima tentativa pedir de novo
    guardados.set(nome, pedido)
  }
  return guardados.get(nome) as Promise<T>
}

/** Arquivos grandes, de uma página só: baixa quando ela abre, para não pesar no início de quem tem internet fraca. */
export function ComJson<T>({ nome, children }: { nome: string; children: (doc: T) => ReactNode }) {
  const [doc, setDoc] = useState<T>()
  const [erro, setErro] = useState(false)
  const carregar = () => { setErro(false); buscar<T>(nome).then(setDoc, () => setErro(true)) }
  useEffect(carregar, [nome])
  if (erro) return <div role="alert"><p>Não foi possível carregar estes dados. Verifique sua conexão.</p><button type="button" onClick={carregar}>Tentar de novo</button></div>
  return doc ? children(doc) : <p className="espera" role="status">Carregando…</p>
}
