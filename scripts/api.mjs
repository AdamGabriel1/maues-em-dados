// Gera a API estática (dist/api/v1) a partir dos mesmos JSON que o site usa.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { paraCsv, series } from '../src/dados.ts'
import { esquema } from './esquema.mjs'

const raiz = join(import.meta.dirname, '..')
const ler = (nome) => JSON.parse(readFileSync(join(raiz, 'public/data', `${nome}.json`)))
const indice = []

function gravar(caminho, descricao, meta, conteudo) {
  const arquivo = join(raiz, 'dist/api/v1', caminho)
  mkdirSync(join(arquivo, '..'), { recursive: true })
  const documento = { meta, ...conteudo }
  writeFileSync(arquivo, JSON.stringify(documento))
  const formato = join(raiz, 'dist/api/v1/schema', caminho)
  mkdirSync(join(formato, '..'), { recursive: true })
  writeFileSync(formato, JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', title: descricao, ...esquema([documento]) }))
  indice.push({ caminho, descricao, esquema: `schema/${caminho}`, fonte: meta.fonte, coletado_em: meta.coletado_em })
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

const rede = ler('saude_rede')
gravar('saude/estabelecimentos.json', 'Estabelecimentos de saúde e leitos', rede.meta, { unidades: rede.unidades, leitos: rede.leitos })
const emprego = ler('emprego')
gravar('emprego.json', 'Pessoas ocupadas em empresas e órgãos', emprego.meta, { municipios: emprego.municipios, setores: emprego.setores })
const assistencia = ler('assistencia')
gravar('assistencia.json', 'CadÚnico e Bolsa Família', assistencia.meta, { municipios: assistencia.municipios })
const eleicoes = ler('eleicoes')
gravar('eleicoes.json', 'Comparecimento e votos para prefeito', eleicoes.meta, { eleicoes: eleicoes.eleicoes })
const energia = ler('energia')
gravar('energia.json', 'Horas e vezes sem energia por ano', energia.meta, { anos: energia.anos })
const seguranca = ler('seguranca')
gravar('saude/homicidios.json', 'Homicídios e taxa por 100 mil', seguranca.meta, { locais: seguranca.locais })
const infraestrutura = ler('infraestrutura')
gravar('infraestrutura.json', 'Frota de veículos e internet em casa', infraestrutura.meta, { municipios: infraestrutura.municipios })
const vizinhos = ler('vizinhos')
gravar('educacao/vizinhos.json', 'Escolas de Maués e vizinhos no último censo', vizinhos.meta, { municipios: vizinhos.municipios })

const caged = ler('caged')
gravar('emprego-mensal.json', 'Admissões e desligamentos com carteira, por mês', caged.meta, { meses: caged.meses, setores_12_meses: caged.setores_12_meses })

const repasses = ler('repasses')
gravar('repasses.json', 'Repasses federais por mês e finalidade, e emendas pagas a órgãos municipais', repasses.meta, { meses: repasses.meses, emendas: repasses.emendas })
const compras = ler('compras')
gravar('compras.json', 'Compras da prefeitura publicadas no PNCP, por trimestre', compras.meta, { trimestres: compras.trimestres })

const locais = ler('locais')
gravar('locais.json', 'Localização das escolas e das unidades públicas de saúde', locais.meta, { escolas: locais.pontos_escolas, atendimento: locais.atendimento })

const porEscola = ler('escolas-historico')
gravar('escolas/historico.json', 'O que cada escola tinha em cada ano', porEscola.meta, { itens: porEscola.itens, nomes: porEscola.nomes, anos: porEscola.anos })
const secoes = ler('secoes')
gravar('eleicoes/secoes.json', 'Votos por local de votação e seção', secoes.meta, { eleicoes: secoes.eleicoes })
const emendas = ler('emendas')
gravar('emendas.json', 'Emendas parlamentares: finalidade e execução declarada', emendas.meta, { especiais: emendas.especiais, convenios: emendas.convenios, parcerias: emendas.parcerias })

const monitor = ler('monitor')
gravar('monitor.json', 'Fontes que não responderam em cada dia verificado', monitor.meta, { fontes: monitor.fontes, dias: monitor.dias })

// Todas as séries anuais de Maués em uma tabela só, para abrir em planilha.
const historico = series({
  populacao, serie, ideb, mortalidade, seguranca, nascimentos, economia, emprego, guarana, orcamento, assistencia, infraestrutura, energia, chuva, queimadas,
})
const anos = [...new Set(historico.flatMap((s) => Object.keys(s.anos)))].sort()
const linhas = anos.map((a) => [a, ...historico.map((s) => s.anos[a] ?? '')])
const metaHistorico = {
  fonte: 'Maués em Dados, a partir das fontes listadas em cada série',
  url: 'https://adamgabriel1.github.io/maues-em-dados/',
  ano_referencia: `${anos[0]}-${anos.at(-1)}`,
  coletado_em: historico.map((s) => s.meta.coletado_em).sort().at(-1),
}
gravar('historico.json', 'Todas as séries anuais de Maués', metaHistorico, {
  series: historico.map(({ id, nome, unidade, meta, anos }) => ({ id, nome, unidade, fonte: meta.fonte, anos })),
})
writeFileSync(join(raiz, 'dist/api/v1/historico.csv'), paraCsv({ colunas: ['Ano', ...historico.map((s) => `${s.nome} (${s.unidade})`)], linhas }, metaHistorico))

writeFileSync(join(raiz, 'dist/api/v1/index.json'), JSON.stringify({ versao: 1, recursos: indice }, null, 2))
console.log(`api/v1: ${indice.length} recursos`)
