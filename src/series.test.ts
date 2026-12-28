import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { esquema } from '../scripts/esquema.mjs'
import { desatualizado, mudanca, series, type Dados, type Serie } from './dados.ts'

const ler = (nome: string) => JSON.parse(readFileSync(new URL(`../public/data/${nome}.json`, import.meta.url), 'utf8'))
const dados = Object.fromEntries(
  ['populacao', 'ideb', 'mortalidade', 'seguranca', 'nascimentos', 'economia', 'emprego', 'guarana', 'orcamento', 'assistencia', 'infraestrutura', 'energia', 'chuva', 'queimadas']
    .map((n) => [n, ler(n)]).concat([['serie', ler('escolas-serie')]]),
) as unknown as Dados

test('toda série tem pelo menos dois anos com números', () => {
  for (const s of series(dados)) {
    const valores = Object.values(s.anos)
    assert.ok(valores.length >= 2 && valores.every(Number.isFinite), s.id)
  }
})

test('mudança compara os dois anos mais recentes e não divide por zero', () => {
  const s = (anos: Record<string, number>) => ({ anos }) as Serie
  assert.deepEqual(mudanca(s({ 2020: 5, 2022: 10, 2024: 15 })), { antes: '2022', depois: '2024', de: 10, para: 15, variacao: 0.5 })
  assert.equal(mudanca(s({ 2020: 0, 2021: 3 }))!.variacao, null)
  assert.equal(mudanca(s({ 2020: 1 })), null)
})

test('coleta com mais de 75 dias é avisada', () => {
  const hoje = Date.parse('2026-12-27')
  assert.equal(desatualizado('2026-12-01', hoje), false)
  assert.equal(desatualizado('2026-09-01', hoje), true)
})

test('esquema junta tipos, marca o obrigatório e trata anos como mapa', () => {
  const e = esquema([[{ a: 1, anos: { 2020: 1 } }, { a: 1.5, b: null, anos: {} }]])
  assert.equal(e.items!.properties!.a.type, 'number')
  assert.deepEqual(e.items!.required, ['a', 'anos'])
  assert.equal(e.items!.properties!.anos.additionalProperties!.type, 'integer')
})
