import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { mesesCompletos, diaDoAno, filtrar, paraCsv, SEM_FILTRO, soma, ultimaMedicao, type Dados } from './dados.ts'

const ler = (nome: string) => JSON.parse(readFileSync(new URL(`../public/data/${nome}`, import.meta.url), 'utf8'))
const escolas: Dados['escolas'] = ler('escolas.json')

test('sem filtro mostra todas as escolas', () => {
  assert.equal(filtrar(escolas.dados, SEM_FILTRO).length, escolas.dados.length)
})

test('zona urbana e rural dividem o total', () => {
  const [urbana, rural] = ['Urbana', 'Rural'].map((zona) => filtrar(escolas.dados, { ...SEM_FILTRO, zona }).length)
  assert.ok(urbana > 0 && rural > 0)
  assert.equal(urbana + rural, escolas.dados.length)
})

test('busca ignora acento, caixa e ordem', () => {
  const base = { ...escolas.dados[0], nome: 'ESCOLA SÃO JOSÉ' }
  assert.equal(filtrar([base], { ...SEM_FILTRO, busca: ' jose sao' }).length, 1)
  assert.equal(filtrar([base], { ...SEM_FILTRO, busca: 'maria' }).length, 0)
})

test('filtros se combinam', () => {
  const r = filtrar(escolas.dados, { ...SEM_FILTRO, rede: 'Municipal', etapa: 'medio', internet: 'nao' })
  assert.ok(r.every((e) => e.rede === 'Municipal' && e.etapas.medio > 0 && !e.infra.internet))
})

test('CSV escapa separador e aspas e leva a fonte em cada linha', () => {
  const csv = paraCsv({ colunas: ['Nome', 'Total'], linhas: [['A;"B"', 3]] }, escolas.meta)
  assert.ok(csv.startsWith('\uFEFFNome;Total;Fonte'))
  assert.match(csv, /"A;""B""";3;INEP/)
})

test('soma de lista vazia é zero', () => assert.equal(soma([]), 0))

test('dia do ano ignora 29 de fevereiro', () => {
  assert.equal(diaDoAno('2026-01-01'), 0)
  assert.equal(diaDoAno('2024-02-29'), diaDoAno('2024-02-28'))
  assert.equal(diaDoAno('2024-03-01'), 59)
  assert.equal(diaDoAno('2024-12-31'), 364)
})

test('última medição usa a faixa do mesmo dia do ano', () => {
  const rio: Dados['rio'] = ler('rio.json')
  for (const e of rio.estacoes) {
    const m = ultimaMedicao(e)
    assert.equal(m.dia, e.recente.at(-1)![0])
    assert.ok(m.minimo <= m.mediana && m.mediana <= m.maximo)
  }
})

test('o mês em curso não conta como completo', () => {
  assert.equal(mesesCompletos('2026-12-24'), 11)
  assert.equal(mesesCompletos('2026-11-30'), 11)
  assert.equal(mesesCompletos('2026-01-05'), 0)
})
