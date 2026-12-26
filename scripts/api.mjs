// Gera a API estática (dist/api/v1) a partir dos mesmos JSON que o site usa.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const raiz = join(import.meta.dirname, '..')
const ler = (nome) => JSON.parse(readFileSync(join(raiz, 'public/data', `${nome}.json`)))
const indice = []

function gravar(caminho, descricao, meta, conteudo) {
  const arquivo = join(raiz, 'dist/api/v1', caminho)
  mkdirSync(join(arquivo, '..'), { recursive: true })
  writeFileSync(arquivo, JSON.stringify({ meta, ...conteudo }))
  indice.push({ caminho, descricao, fonte: meta.fonte, coletado_em: meta.coletado_em })
}

const escolas = ler('escolas')
gravar('educacao/escolas.json', 'Escolas de Maués no último Censo Escolar', escolas.meta, { dados: escolas.dados })
const serie = ler('escolas-serie')
gravar('educacao/serie.json', 'Totais de escolas e matrículas por ano', serie.meta, { dados: serie.dados })

const populacao = ler('populacao')
gravar('populacao.json', 'Censos, estimativas e idades', populacao.meta, { municipios: populacao.municipios, idades: populacao.idades })

const orcamento = ler('orcamento')
gravar('orcamento.json', 'Receita e despesa por ano e por área, em reais da época', orcamento.meta, {
  municipios: orcamento.municipios, ausencias: orcamento.ausencias,
})

const rio = ler('rio')
gravar('rios/atual.json', 'Última medição de cada estação', rio.meta, {
  estacoes: rio.estacoes.map(({ codigo, nome, municipio, rio, recente }) => ({
    codigo, nome, municipio, rio, data: recente.at(-1)[0], cm: recente.at(-1)[1],
  })),
})
for (const e of rio.estacoes) gravar(`rios/${e.codigo}.json`, `Rio ${e.rio} em ${e.nome}: faixa histórica e medições recentes`, rio.meta, { estacao: e })

const queimadas = ler('queimadas')
gravar('queimadas.json', 'Focos de calor por município, ano e mês', queimadas.meta, { ate: queimadas.ate, municipios: queimadas.municipios })

const chuva = ler('chuva')
gravar('chuva.json', 'Chuva em Maués por ano e mês, em mm', chuva.meta, { estacao: chuva.estacao, anos: chuva.anos })
const guarana = ler('guarana')
gravar('guarana.json', 'Guaraná: toneladas e hectares colhidos por ano', guarana.meta, { anos: guarana.anos })

const nascimentos = ler('nascimentos')
gravar('nascimentos.json', 'Nascidos vivos e mães com menos de 20 anos, com Amazonas e Brasil', nascimentos.meta, { municipios: nascimentos.municipios })
const saneamento = ler('saneamento')
gravar('saneamento.json', 'Domicílios por abastecimento de água, esgoto e lixo no Censo', saneamento.meta, { municipios: saneamento.municipios })
const economia = ler('economia')
gravar('economia.json', 'PIB, lavouras e rebanhos', economia.meta, { pib: economia.pib, lavouras: economia.lavouras, rebanho: economia.rebanho })

const ideb = ler('ideb')
gravar('educacao/ideb.json', 'IDEB por etapa, rede e ano, com os vizinhos', ideb.meta, { etapas: ideb.etapas })
const mortalidade = ler('mortalidade')
gravar('saude/mortalidade-infantil.json', 'Óbitos antes de um ano por mil nascidos vivos', mortalidade.meta, { locais: mortalidade.locais })
const vacinacao = ler('vacinacao')
gravar('saude/vacinacao.json', 'Cobertura vacinal de crianças até 2022', vacinacao.meta, { metas: vacinacao.metas, locais: vacinacao.locais })

writeFileSync(join(raiz, 'dist/api/v1/index.json'), JSON.stringify({ versao: 1, recursos: indice }, null, 2))
console.log(`api/v1: ${indice.length} recursos`)
