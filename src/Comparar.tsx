import { decimal, maesAdolescentes, porcento, reais, soma, ultimoAno, type Dados, type Meta } from './dados.ts'
import { Barras, Grafico } from './Grafico.tsx'

type Item = { titulo: string; arquivo: string; meta: Meta; nota: string; valores: { nome: string; valor: number }[]; formato: (v: number) => string }

export default function Comparar(d: Dados) {
  const locais = d.populacao.municipios.map((m) => m.nome)
  const populacao = (i: number, ano: string | number) => {
    const m = d.populacao.municipios[i]
    return m.estimativas[String(ano)] ?? m.censos['2022']
  }
  /** Último ano que existe nos três: comparar anos diferentes enganaria. */
  const comum = (porLocal: Record<string, unknown>[]) =>
    Object.keys(porLocal[0]).filter((a) => porLocal.every((p) => a in p)).sort().at(-1)!
  const item = (titulo: string, arquivo: string, meta: Meta, nota: string, valor: (i: number) => number, formato: (v: number) => string): Item =>
    ({ titulo, arquivo, meta, nota, formato, valores: locais.map((nome, i) => ({ nome, valor: valor(i) })) })
  const pct = (v: number) => `${v}%`

  const anoIdeb = comum(d.ideb.etapas.anos_iniciais.map((m) => m.redes['Pública']))
  const anoMorte = comum(d.mortalidade.locais.slice(0, 3).map((l) => l.anos))
  const anoPib = comum(Object.values(d.economia.pib_vizinhos))
  const anoContas = [...d.orcamento.municipios[0].anos].reverse()
    .find((a) => d.orcamento.municipios.every((m) => m.anos.some((x) => x.ano === a.ano)))!.ano
  const anoTaxa = comum(d.seguranca.locais.slice(0, 3).map((l) => l.taxa))
  const codigos = d.populacao.municipios.map((m) => m.codigo)
  const anoFocos = d.queimadas.anual_ate
  const escolas = d.vizinhos.municipios

  const itens: Item[] = [
    item(`Escolas com internet, ${d.vizinhos.meta.ano_referencia}`, 'escolas-com-internet', d.vizinhos.meta, 'Parte das escolas em atividade.',
      (i) => porcento(escolas[i].com_internet, escolas[i].escolas), pct),
    item(`IDEB dos anos iniciais, ${anoIdeb}`, 'ideb', d.ideb.meta, 'Rede pública, de 0 a 10.',
      (i) => d.ideb.etapas.anos_iniciais[i].redes['Pública'][anoIdeb], decimal),
    item(`Mortalidade infantil, ${anoMorte}`, 'mortalidade', d.mortalidade.meta, 'Por mil nascidos vivos. Varia muito de um ano para outro.',
      (i) => d.mortalidade.locais[i].anos[anoMorte], decimal),
    item('Esgoto ligado a rede, 2022', 'esgoto', d.saneamento.meta, 'Parte dos domicílios.',
      (i) => porcento(d.saneamento.municipios[i].esgoto.rede, d.saneamento.municipios[i].domicilios), pct),
    item('Água da rede geral, 2022', 'agua', d.saneamento.meta, 'Parte dos domicílios.',
      (i) => porcento(d.saneamento.municipios[i].agua.rede, d.saneamento.municipios[i].domicilios), pct),
    item('Internet em casa, 2022', 'internet', d.infraestrutura.meta, 'Parte dos moradores de 10 anos ou mais.',
      (i) => porcento(d.infraestrutura.municipios[i].internet.sim, d.infraestrutura.municipios[i].internet.total), pct),
    item(`PIB por morador, ${anoPib}`, 'pib-por-morador', d.economia.meta, 'PIB dividido pela população do ano (sem estimativa, a do Censo de 2022). Não é a renda das pessoas.',
      (i) => Math.round(d.economia.pib_vizinhos[codigos[i]][anoPib] / populacao(i, anoPib)), (v) => reais(v)),
    item(`Despesa da prefeitura por morador, ${anoContas}`, 'despesa-por-morador', d.orcamento.meta, 'Sem corrigir a inflação, pela população do ano ou, sem estimativa, a do Censo de 2022.',
      (i) => Math.round(d.orcamento.municipios[i].anos.find((a) => a.ano === anoContas)!.despesa / populacao(i, anoContas)), (v) => reais(v)),
    item(`Homicídios por 100 mil moradores, ${anoTaxa}`, 'homicidios', d.seguranca.meta, 'Atlas da Violência. Poucos casos mudam muito a taxa.',
      (i) => d.seguranca.locais[i].taxa[anoTaxa], decimal),
    item(`Focos de calor por mil moradores, ${anoFocos}`, 'focos', d.queimadas.meta, 'Município grande e com muita floresta tende a ter mais focos.',
      (i) => Math.round((10000 * soma(d.queimadas.municipios[i].anos[anoFocos])) / populacao(i, anoFocos)) / 10, decimal),
    item(`População estimada, ${ultimoAno(d.populacao.municipios[0].estimativas)}`, 'populacao', d.populacao.meta, 'Para dar a escala dos outros números.',
      (i) => populacao(i, ultimoAno(d.populacao.municipios[i].estimativas)), (v) => v.toLocaleString('pt-BR')),
  ]

  return (
    <>
      <h1>Comparar com os vizinhos</h1>
      <p className="abertura">
        Maués ao lado de Itacoatiara e Parintins, usando o mesmo ano e a mesma fonte para os três. Nascimentos de mães adolescentes,
        {' '}{maesAdolescentes(d.nascimentos.municipios[0].anos.at(-1)!)}% em Maués, são comparados na página de população.
      </p>
      <h2 className="so-leitor">Gráficos</h2>
      <div className="dupla">
        {itens.map((x) => (
          <Grafico
            key={x.arquivo} titulo={x.titulo} meta={x.meta} arquivo={`comparacao-${x.arquivo}`} nota={x.nota}
            tabela={{ colunas: ['Município', 'Valor'], linhas: x.valores.map((v) => [v.nome, v.valor]) }}
          >
            <Barras itens={x.valores} formato={x.formato} />
          </Grafico>
        ))}
      </div>
    </>
  )
}
