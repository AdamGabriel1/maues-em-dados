import { numero, porcento, SANEAMENTO, type Dados, type TemaSaneamento } from './dados.ts'
import { Barras, Grafico } from './Grafico.tsx'

const temas = Object.keys(SANEAMENTO) as TemaSaneamento[]

export default function Saneamento({ saneamento }: Dados) {
  const { meta, municipios } = saneamento
  const maues = municipios[0]
  const parte = (valor: number) => porcento(valor, maues.domicilios)
  return (
    <>
      <h1>Saneamento</h1>
      <p className="abertura">
        No Censo de {meta.ano_referencia}, {parte(maues.esgoto.rede)}% dos domicílios de Maués tinham esgoto ligado a uma rede,{' '}
        {parte(maues.lixo.queimado)}% queimavam o lixo e {parte(maues.agua.rio)}% pegavam água principalmente de rio, igarapé ou lago.
      </p>
      <p>São {numero(maues.domicilios)} domicílios ocupados. Os números contam a principal forma usada em cada um.</p>
      <h2 className="so-leitor">Gráficos</h2>
      {temas.map((tema) => {
        const itens = Object.entries(SANEAMENTO[tema].itens)
        return (
          <Grafico
            key={tema} titulo={SANEAMENTO[tema].titulo} meta={meta} arquivo={`maues-saneamento-${tema}`}
            nota="Em % dos domicílios de Maués. A tabela compara com os vizinhos."
            tabela={{
              colunas: ['Forma', 'Domicílios em Maués', ...municipios.map((m) => `${m.nome} (%)`)],
              linhas: itens.map(([k, nome]) => [nome, maues[tema][k], ...municipios.map((m) => porcento(m[tema][k], m.domicilios))]),
            }}
          >
            <Barras itens={itens.map(([k, nome]) => ({ nome, valor: maues[tema][k] }))} total={maues.domicilios} formato={(v) => (v && !parte(v) ? 'menos de 1%' : `${parte(v)}%`)} />
          </Grafico>
        )
      })}
    </>
  )
}
