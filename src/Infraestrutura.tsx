import { decimal, numero, porcento, type Dados } from './dados.ts'
import { Barras, Grafico } from './Grafico.tsx'
import { PorAno } from './graficos.tsx'

const TIPOS = { motos: 'Motocicletas', motonetas: 'Motonetas', automoveis: 'Automóveis', caminhonetes: 'Caminhonetes' }

export default function Infraestrutura({ energia, infraestrutura }: Dados) {
  const { meta, municipios } = infraestrutura
  const maues = municipios[0]
  const anosConexao = [...new Set(municipios.flatMap((m) => Object.values(m.conexoes).flatMap(Object.keys)))].sort()
  const conexao = (tipo: 'banda_larga_fixa' | 'celular', titulo: string, nota: string) => {
    const anos = anosConexao.filter((a) => municipios.some((m) => m.conexoes[tipo][a]))
    return (
      <Grafico
        titulo={titulo} meta={meta} arquivo={`maues-anatel-${tipo}`} nota={nota}
        tabela={{ colunas: ['Ano', ...municipios.map((m) => m.nome)], linhas: anos.map((a) => [a, ...municipios.map((m) => m.conexoes[tipo][a]?.valor ?? 'sem dado')]) }}
      >
        <PorAno dados={anos.map((a) => ({ ano: a, Maués: maues.conexoes[tipo][a]?.valor }))} series={['Maués']} descricao={titulo} formato={decimal} barras />
      </Grafico>
    )
  }
  const anosFrota = Object.keys(maues.frota)
  const anoFrota = anosFrota.at(-1)!
  const luz = Object.entries(energia.anos)
  const [anoLuz, ultimo] = luz.findLast(([, a]) => a.meses === 12)!
  return (
    <>
      <h1>Luz, internet e transporte</h1>
      <p className="abertura">
        Em {anoLuz}, cada consumidor da região de Maués ficou em média {decimal(ultimo.horas)} horas sem energia. No Censo de 2022,{' '}
        {porcento(maues.internet.sim, maues.internet.total)}% dos moradores com 10 anos ou mais tinham internet em casa.
      </p>

      <h2>Energia elétrica</h2>
      <div className="dupla">
        <Grafico
          titulo="Horas sem energia por ano" meta={energia.meta} arquivo="maues-horas-sem-luz"
          nota={`Média do conjunto elétrico que inclui Maués (hoje, ${ultimo.conjunto}), com outros municípios. Não vale para quem não está ligado à rede.`}
          tabela={{ colunas: ['Ano', 'Horas sem energia', 'Interrupções', 'Meses informados', 'Conjunto'], linhas: luz.map(([a, v]) => [a, v.horas, v.vezes, v.meses, v.conjunto]) }}
        >
          <PorAno dados={luz.filter(([, v]) => v.meses === 12).map(([a, v]) => ({ ano: a, Horas: v.horas }))} series={['Horas']} descricao="Horas sem energia" barras />
        </Grafico>
        <Grafico
          titulo="Quantas vezes faltou energia" meta={energia.meta} arquivo="maues-interrupcoes"
          nota="Número médio de interrupções por consumidor no conjunto, só em anos completos."
          tabela={{ colunas: ['Ano', 'Interrupções'], linhas: luz.map(([a, v]) => [a, v.vezes]) }}
        >
          <PorAno dados={luz.filter(([, v]) => v.meses === 12).map(([a, v]) => ({ ano: a, Interrupções: v.vezes }))} series={['Interrupções']} descricao="Interrupções de energia" barras />
        </Grafico>
      </div>

      <h2>Internet em casa</h2>
      <Grafico
        titulo="Moradores com internet em casa, Censo 2022" meta={meta} arquivo="maues-internet-em-casa"
        nota="Pessoas de 10 anos ou mais. Não diz se a conexão é boa, nem se é fixa ou pelo celular."
        tabela={{ colunas: ['Município', 'Moradores', 'Com internet', '% com internet'], linhas: municipios.map((m) => [m.nome, m.internet.total, m.internet.sim, porcento(m.internet.sim, m.internet.total)]) }}
      >
        <Barras itens={municipios.map((m) => ({ nome: m.nome, valor: porcento(m.internet.sim, m.internet.total) }))} total={100} formato={(v) => `${v}%`} />
      </Grafico>

      <div className="dupla">
        {conexao('banda_larga_fixa', 'Internet fixa: acessos por 100 domicílios', 'Contratos registrados na Anatel. Antena por satélite de empresa sem registro não entra. Anos ausentes não têm dado na fonte.')}
        {conexao('celular', 'Celular: linhas por 100 moradores', 'Linhas, não pessoas. A fonte não tem o número de Maués em alguns anos, que ficam de fora.')}
      </div>

      <h2>Veículos</h2>
      <p>Em {anoFrota} havia {numero(maues.frota[anoFrota].total)} veículos registrados em Maués. Barcos não entram nesta conta.</p>
      <div className="dupla">
        <Grafico
          titulo="Veículos registrados por ano" meta={meta} arquivo="maues-frota"
          tabela={{ colunas: ['Ano', ...municipios.map((m) => m.nome)], linhas: anosFrota.map((a) => [a, ...municipios.map((m) => m.frota[a]?.total ?? '')]) }}
        >
          <PorAno dados={anosFrota.map((a) => ({ ano: a, Maués: maues.frota[a].total }))} series={['Maués']} descricao="Veículos registrados" />
        </Grafico>
        <Grafico
          titulo={`Tipos de veículo em ${anoFrota}`} meta={meta} arquivo="maues-frota-por-tipo"
          nota="Os quatro tipos mais comuns."
          tabela={{ colunas: ['Tipo', 'Veículos'], linhas: Object.entries(TIPOS).map(([k, nome]) => [nome, maues.frota[anoFrota][k] ?? 0]) }}
        >
          <Barras itens={Object.entries(TIPOS).map(([k, nome]) => ({ nome, valor: maues.frota[anoFrota][k] ?? 0 }))} />
        </Grafico>
      </div>
    </>
  )
}
