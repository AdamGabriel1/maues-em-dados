import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { atividades } from './atividades.ts'
import { boletim, paraWhatsApp } from './boletim.ts'
import { CALENDARIO, COLHEITA, DEFESOS, mesesDoPeriodo, noPeriodo, PLANTIO } from './calendario.ts'
import type { Dados } from './dados.ts'

const ler = (nome: string) => JSON.parse(readFileSync(new URL(`../public/data/${nome}.json`, import.meta.url), 'utf8'))
const dados = Object.fromEntries(
  ['populacao', 'ideb', 'mortalidade', 'seguranca', 'nascimentos', 'economia', 'emprego', 'guarana', 'orcamento', 'assistencia', 'infraestrutura', 'energia', 'chuva', 'queimadas', 'rio', 'caged', 'saneamento', 'monitor']
    .map((n) => [n, ler(n)]).concat([['serie', ler('escolas-serie')]]),
) as unknown as Dados

test('defeso atravessa a virada do ano e inclui o primeiro e o último dia', () => {
  const [tambaqui, outros] = DEFESOS
  for (const [dia, esperado] of [['2026-10-01', true], ['2027-01-15', true], ['2027-03-31', true], ['2027-04-01', false], ['2026-09-30', false]] as const) {
    assert.equal(noPeriodo(new Date(`${dia}T12:00:00`), tambaqui), esperado, dia)
  }
  assert.equal(noPeriodo(new Date('2026-11-14T12:00:00'), outros), false)
  assert.deepEqual(mesesDoPeriodo(outros), [11, 12, 1, 2, 3])
})

test('calendários só têm meses de 1 a 12', () => {
  for (const [nome, meses] of [...PLANTIO, ...COLHEITA, ...CALENDARIO]) assert.ok(meses.length && meses.every((m) => m >= 1 && m <= 12), nome)
})

test('boletim não apresenta leitura velha de rio como atual', () => {
  const atual = new Date(`${dados.rio.estacoes[1].recente.at(-1)![0]}T12:00:00Z`)
  assert.match(boletim(dados, atual).blocos[0].linhas[1], /do normal|para a época|nesta época/)
  const depois = new Date(atual.getTime() + 60 * 864e5)
  assert.ok(boletim(dados, depois).blocos[0].linhas.every((l) => l.includes('sem leitura nova')))
})

test('mês sem nenhuma chuva aparece como suspeita, não como fato', () => {
  const com = (mm: number) => paraWhatsApp(boletim({ ...dados, chuva: { ...dados.chuva, anos: { 2026: [mm] } } }, new Date(2026, 5, 1)))
  assert.match(com(0), /pode ser falha do aparelho/)
  assert.match(com(80), /80 mm em janeiro de 2026/)
})

test('boletim funciona em todos os meses e não deixa valor quebrado', () => {
  for (let m = 0; m < 12; m++) assert.doesNotMatch(paraWhatsApp(boletim(dados, new Date(2026, m, 20))), /undefined|NaN|null/)
})

test('atividades têm respostas calculadas e a água soma o total de domicílios', () => {
  const lista = atividades(dados)
  assert.ok(lista.length === 5 && lista.every((a) => a.perguntas.length >= 3))
  assert.doesNotMatch(JSON.stringify(lista), /undefined|NaN|null/)
  const agua = lista[4].tabela.linhas.reduce((t, l) => t + Number(l[1]), 0)
  assert.equal(agua, dados.saneamento.municipios[0].domicilios)
})

test('monitor só cita fontes conhecidas', () => {
  for (const falhas of Object.values(dados.monitor.dias)) assert.ok(falhas.every((f) => dados.monitor.fontes.includes(f)))
})
