import { numero, porcento, reais, type CampoAssistencia, type Dados } from './dados.ts'
import { Grafico } from './Grafico.tsx'
import { PorAno } from './graficos.tsx'

export default function Assistencia({ assistencia }: Dados) {
  const { meta, municipios } = assistencia
  const anos = Object.keys(municipios[0].anos).sort()
  /** O valor mais recente de um campo: cada um pode parar em um ano diferente. */
  const ultimo = (campo: CampoAssistencia) => {
    const ano = anos.findLast((a) => municipios[0].anos[a][campo])!
    return { ano, ...municipios[0].anos[ano][campo]! }
  }
  const bolsa = ultimo('familias_bolsa')
  const cadastro = ultimo('pessoas_cadunico')
  const coluna = (campo: CampoAssistencia) => anos.flatMap((a) => {
    const v = municipios[0].anos[a][campo]
    return v ? [{ ano: a, mes: v.mes, valor: v.valor }] : []
  })
  const mes = (m: number) => String(m).padStart(2, '0')
  const grafico = (titulo: string, campo: CampoAssistencia, arquivo: string, formato: (v: number) => string, nota: string) => {
    const itens = coluna(campo)
    return (
      <Grafico
        titulo={titulo} meta={meta} arquivo={arquivo} nota={nota}
        tabela={{ colunas: ['Ano', titulo, 'Mês do dado'], linhas: itens.map((i) => [i.ano, i.valor, `${mes(i.mes)}/${i.ano}`]) }}
      >
        <PorAno dados={itens.map((i) => ({ ano: i.ano, [titulo]: i.valor }))} series={[titulo]} descricao={titulo} formato={formato} barras />
      </Grafico>
    )
  }
  return (
    <>
      <h1>Assistência social</h1>
      <p className="abertura">
        Em {mes(bolsa.mes)}/{bolsa.ano}, {numero(bolsa.valor)} famílias de Maués recebiam o Bolsa Família. Em {mes(cadastro.mes)}/{cadastro.ano},{' '}
        {numero(cadastro.valor)} pessoas estavam no Cadastro Único, a porta de entrada dos programas sociais.
      </p>
      <h2 className="so-leitor">Gráficos</h2>
      <div className="dupla">
        {grafico('Famílias no Bolsa Família', 'familias_bolsa', 'maues-bolsa-familia', numero, 'Último mês com dado em cada ano. Entre 2022 e 2023 o programa mudou de nome e de regras, e há anos sem o número na fonte.')}
        {grafico('Valor pago no mês', 'repasse_bolsa', 'maues-bolsa-familia-valor', reais, 'Total repassado às famílias em um único mês, sem corrigir a inflação.')}
        {grafico('Famílias no Cadastro Único', 'familias_cadunico', 'maues-cadunico-familias', numero, 'Famílias de baixa renda cadastradas.')}
        {grafico('Pessoas no Cadastro Único', 'pessoas_cadunico', 'maues-cadunico-pessoas', numero, 'Cadastro desatualizado pode contar quem já se mudou.')}
      </div>
      <h2>Comparação com os vizinhos</h2>
      <div className="rolagem" tabIndex={0} role="region" aria-label="Tabela: assistência social nos três municípios">
        <table>
          <thead><tr><th scope="col">Município</th><th scope="col">Famílias no CadÚnico</th><th scope="col">No Bolsa Família</th><th scope="col">Parte que recebe</th></tr></thead>
          <tbody>
            {municipios.map((m) => {
              const ano = Object.keys(m.anos).sort().findLast((a) => m.anos[a].familias_bolsa && m.anos[a].familias_cadunico)!
              const v = m.anos[ano]
              return (
                <tr key={m.codigo}>
                  <th scope="row">{m.nome} ({ano})</th><td>{numero(v.familias_cadunico!.valor)}</td><td>{numero(v.familias_bolsa!.valor)}</td>
                  <td>{porcento(v.familias_bolsa!.valor, v.familias_cadunico!.valor)}%</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
