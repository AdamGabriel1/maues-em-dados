import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { cartoes, legenda } from './cartoes.ts'
import type { Dados } from './dados.ts'
import { distanciaKm, escolasNoMapa, projetar } from './locais.ts'
import { cumpriu, distancia, metas } from './metas.ts'
import { ASSUNTOS, pedido, type Assunto } from './pedido.ts'
import { cadunico, eleicao, paraIcs, prazos, somarMeses } from './prazos.ts'

const pasta = new URL('../public/data/', import.meta.url)
const dados = Object.fromEntries(readdirSync(pasta).filter((a) => a.endsWith('.json')).map((a) => [a === 'escolas-serie.json' ? 'serie' : a.slice(0, -5), JSON.parse(readFileSync(new URL(a, pasta), 'utf8'))])) as unknown as Dados

test('prazo do título repete a data que o TSE usou em 2024', () => {
  assert.equal(eleicao(2024), '2024-10-06')
  assert.equal(eleicao(2028), '2028-10-01')
  assert.equal(prazos('2024-01-01').find((p) => p.titulo.includes('2024'))!.fim, '2024-05-08')
})
test('prazos somem depois do último dia e o do defeso passa para o ano seguinte', () => {
  const tambaqui = (hoje: string) => prazos(hoje).find((p) => p.titulo.endsWith('tambaqui'))!
  assert.deepEqual([tambaqui('2026-12-30').inicio, tambaqui('2026-12-30').fim], ['2026-09-01', '2026-12-30'])
  assert.equal(tambaqui('2026-12-31').inicio, '2027-09-01')
  assert.ok(prazos('2027-01-19').some((p) => p.titulo.startsWith('Matrícula de novos alunos (')))
  assert.ok(!prazos('2027-01-20').some((p) => p.titulo.startsWith('Matrícula')))
  for (const hoje of ['2026-12-31', '2027-02-14', '2030-07-01']) assert.ok(prazos(hoje).every((p) => p.fim >= hoje), hoje)
})
test('somar meses não passa do fim do mês', () => {
  assert.equal(somarMeses('2026-08-31', 6), '2027-02-28')
  assert.equal(cadunico('2025-03-10').fim, '2027-03-10')
})
test('arquivo de agenda segue a norma', () => {
  const ics = paraIcs([{ titulo: 'Ação, já; ok', fim: '2026-12-31', texto: 'é'.repeat(100), fonte: 'x', url: '' }], new Date('2026-01-02T03:04:05.678Z'))
  assert.ok(ics.split('\r\n').every((l) => Buffer.byteLength(l) <= 75))
  assert.match(ics, /DTSTAMP:20260102T030405Z/)
  assert.match(ics, /DTEND;VALUE=DATE:20270101/)
  assert.ok(ics.replaceAll('\r\n ', '').includes('SUMMARY:Último dia: Ação\\, já\\; ok'))
  assert.ok(!/[^\r]\n/.test(ics))
})
test('metas: menor é melhor na mortalidade e tudo vem com fonte', () => {
  const lista = metas(dados)
  const bebes = lista.find((a) => a.menor)!
  assert.equal(cumpriu({ ...bebes, valor: 8 }), true)
  assert.equal(cumpriu({ ...bebes, valor: 8.1 }), false)
  assert.match(distancia({ ...bebes, valor: 10 }), /^Precisa baixar 2 /)
  assert.equal(distancia({ ...lista[0], valor: 5, alvo: 6 }), 'Falta 1 ponto.')
  for (const a of lista) assert.ok(Number.isFinite(a.valor) && /^https?:/.test(a.url) && a.ano !== 'undefined', a.nome)
})
test('pedido cita a compra escolhida e nunca sai com número faltando', () => {
  const compra = Object.values(dados.compras.trimestres).flat()[3]
  assert.ok(pedido('compra', dados, compra.id).includes(compra.objeto))
  for (const a of Object.keys(ASSUNTOS) as Assunto[]) assert.doesNotMatch(pedido(a, dados, 'nao-existe'), /undefined|NaN|null/, a)
})
test('todo cartão tem número, texto e fonte', () => {
  const lista = cartoes(dados)
  assert.equal(new Set(lista.map((c) => c.id)).size, lista.length)
  for (const c of lista) assert.doesNotMatch(legenda(c), /undefined|NaN|null/, c.id)
})
test('rio sem leitura recente não vira cartão', () => {
  const rios = (hoje: string) => cartoes(dados, new Date(hoje)).filter((c) => c.id.startsWith('rio-')).length
  assert.equal(rios('2100-01-01'), 0)
  assert.equal(rios('2000-01-01'), dados.rio.estacoes.length)
})
test('distância e projeção do mapa', () => {
  assert.ok(Math.abs(distanciaKm([-57.7, -3], [-57.7, -4]) - 111.2) < 0.1)
  const p = projetar([[0, 0], [2, 1]], 100)
  assert.deepEqual(p.xy([0, 1]).map(Math.round), [0, 0])
  assert.equal(Math.round(p.xy([2, 0])[0]), 100)
  const lista = escolasNoMapa(dados)
  assert.ok(lista.length > 100 && lista[0].km >= lista.at(-1)!.km && lista[0].km < 200)
})
