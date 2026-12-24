import { data, type Dados } from './dados.ts'

export default function Fontes({ escolas, serie }: Dados) {
  const base = import.meta.env.BASE_URL
  return (
    <div className="texto">
      <h1>Fontes e método</h1>
      <p className="abertura">De onde vêm os números, o que fazemos com eles e o que eles não dizem.</p>

      <h2>Escolas e matrículas</h2>
      <p>
        Usamos os <a href={serie.meta.url}>microdados do Censo Escolar</a>, publicados pelo INEP. O censo é anual e as próprias
        escolas informam os dados. O ano mais recente aqui é {escolas.meta.ano_referencia}. Verificamos se havia atualização em{' '}
        {data(escolas.meta.verificado_em)}.
      </p>
      <h3>O que fazemos</h3>
      <ul>
        <li>Baixamos o arquivo de cada ano e separamos as linhas de Maués (código IBGE 1302900).</li>
        <li>Contamos só escolas em atividade. Paralisadas e extintas ficam fora.</li>
        <li>Conferimos ano, município, códigos repetidos, valores inválidos e variações bruscas. Se algo falhar, o site não é atualizado.</li>
        <li>Nenhum valor é estimado ou completado por nós.</li>
      </ul>
      <h3>O que os dados não dizem</h3>
      <ul>
        <li>Matrícula não é o mesmo que estudante: uma pessoa pode ter mais de uma.</li>
        <li>Ter internet ou biblioteca não indica a qualidade nem se os estudantes usam.</li>
        <li>A lista mostra o retrato do censo, não a situação de hoje.</li>
        <li>O INEP não informa a localização das escolas no mapa nesses arquivos.</li>
      </ul>
      <h3>Dados pessoais</h3>
      <p>Publicamos apenas informações das escolas. Telefones e dados de gestores, docentes e estudantes ficam fora.</p>
      <h3>Licença</h3>
      <p>
        Os dados são do INEP e foram filtrados e resumidos por este projeto. Não encontramos uma licença específica dos microdados;
        o site do INEP indica Creative Commons Atribuição-SemDerivações 3.0 para o seu conteúdo. Este painel não é um site oficial.
      </p>

      <h2>Arquivos</h2>
      <ul>
        <li><a href={`${base}data/escolas.json`}>Escolas em {escolas.meta.ano_referencia} (JSON)</a></li>
        <li><a href={`${base}data/escolas-serie.json`}>Totais por ano (JSON)</a></li>
      </ul>
      <h3>Arquivos originais</h3>
      <ul className="anos">
        {serie.dados.map((d) => <li key={d.ano}><a href={d.origem.url}>{d.ano}</a>, coletado em {data(d.origem.coletado_em)}</li>)}
      </ul>
    </div>
  )
}
