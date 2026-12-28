// JSON Schema deduzido dos próprios dados: descreve o formato publicado, não regras de validação.

const tipo = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v === 'number' && Number.isInteger(v) ? 'integer' : typeof v)

/** O esquema que descreve todos os valores da lista. */
export function esquema(valores) {
  const tipos = [...new Set(valores.map(tipo))]
  if (tipos.includes('number')) tipos.splice(0, tipos.length, ...tipos.filter((t) => t !== 'integer'))
  const saida = { type: tipos.length === 1 ? tipos[0] : tipos }
  const listas = valores.filter(Array.isArray)
  const itens = listas.flat(1)
  if (itens.length) saida.items = esquema(itens)
  const objetos = valores.filter((v) => tipo(v) === 'object')
  if (!objetos.length) return saida
  const chaves = [...new Set(objetos.flatMap(Object.keys))]
  // Chaves que são anos ou datas mudam a cada coleta: descreve só o valor.
  if (chaves.length && chaves.every((k) => /^\d{4}(-\d\d){0,2}$/.test(k))) {
    saida.additionalProperties = esquema(objetos.flatMap(Object.values))
    return saida
  }
  saida.properties = Object.fromEntries(chaves.map((k) => [k, esquema(objetos.filter((o) => k in o).map((o) => o[k]))]))
  saida.required = chaves.filter((k) => objetos.every((o) => k in o))
  return saida
}
