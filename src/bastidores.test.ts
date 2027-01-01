import assert from 'node:assert/strict'
import { test } from 'node:test'
import { duracao, resumirColetas, resumirExecucoes } from './bastidores.ts'
import { paraQue, porAutor, situacao } from './emendas.ts'
import { daEscola, evolucao, mudancasDaEscola, type HistoricoEscolar } from './historicoEscolar.ts'
import { porLocal, resumo } from './votos.ts'

const meta = { fonte: '', url: '', ano_referencia: '', coletado_em: '', verificado_em: '' }

test('coletas: falhas primeiro e duração comum só das que deram certo', () => {
  const r = resumirColetas({ a: [['2026-01-01', 10, true], ['2026-02-01', 30, true], ['2026-03-01', 20, true]], b: [['2026-03-01', 5, false]] })
  assert.deepEqual(r.map((x) => [x.nome, x.comum, x.falhas]), [['b', null, 1], ['a', 20, 0]])
  assert.deepEqual([59, 90, 3700].map(duracao), ['59 s', '2 min', '1 h 2 min'])
})
test('execuções: a mais nova de cada tarefa, sem contar cancelada como falha', () => {
  const e = (name: string, conclusion: string | null, status = 'completed') => ({ name, conclusion, status, event: 'push', html_url: 'u', run_started_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:01:05Z' })
  const r = resumirExecucoes([e('P', null, 'in_progress'), e('P', 'failure'), e('P', 'cancelled'), e('T', 'timed_out')])
  assert.deepEqual(r.map((x) => [x.nome, x.resultado, x.falhas, x.vezes, x.segundos]), [['P', 'Em andamento', 1, 3, 65], ['T', 'Falhou', 1, 1, 65]])
})
test('história da escola: mudança usa o começo da situação atual', () => {
  const doc: HistoricoEscolar = {
    meta, itens: ['internet', 'agua'], nomes: { x: 'X', y: 'Y' },
    anos: { 2007: { x: [5, '0-'], y: [5, '01'] }, 2008: { x: [5, '11'] }, 2009: { x: [5, '01'] }, 2010: { x: [6, '11'], y: [1, '-1'] } },
  }
  assert.deepEqual(mudancasDaEscola(daEscola(doc, 'x')), [{ nome: 'Internet', ganhou: true, desde: '2010' }])
  assert.deepEqual(evolucao(doc, 'internet').map((e) => [e.ano, e.parte]), [['2007', 0], ['2008', 100], ['2009', 0]])
})
test('votos: válidos sem brancos e nulos, e empate não vira vitória', () => {
  const t = { turno: 1, candidaturas: [{ numero: 1, nome: 'A' }, { numero: 2, nome: 'B' }], locais: [{ nome: 'L', ponto: null, secoes: [[7, 30, 10, 5, 5]] }, { nome: 'M', ponto: null, secoes: [[8, 5, 5, 0, 0]] }] }
  assert.deepEqual(porLocal(t, 0).map((l) => [l.nome, l.parte, l.primeiro]), [['L', 75, 'A'], ['M', 50, 'Empate']])
  assert.deepEqual([resumo(t, 0).parte, resumo(t, 0).venceu, resumo(t, 1).venceu], [70, 1, 0])
})
test('emendas: junta o nome com e sem acento e ignora a impedida', () => {
  const e = { ano: 2023, areas: [], valor: 10, impedida: false, executado: 0, declarado_em: null }
  const p = { destino: '', objeto: '', situacao: '', inicio: null, fim: null }
  const doc = { meta, convenios: [], especiais: [{ ...e, autor: 'PLÍNIO' }, { ...e, autor: 'PLÍNIO', impedida: true }], parcerias: [{ ...p, autor: 'PLINIO', valor: 5 }] }
  assert.deepEqual(porAutor(doc), [{ nome: 'PLÍNIO', valor: 15 }])
  assert.equal(situacao(doc.especiais[0]), 'Prefeitura declarou que nada foi executado')
  assert.match(situacao(doc.especiais[1]), /^Impedida/)
  assert.match(paraQue('INCREMENTO AO PISO DA ATENÇÃO PRIMÁRIA'), /postos de saúde/)
})
