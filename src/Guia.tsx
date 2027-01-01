import { Link } from 'react-router'

const PUBLICOS: [string, string, [string, string][]][] = [
  ['Sou professor ou professora', 'Para planejar aulas e conhecer a rede de ensino.', [['/aula', 'Exercícios para imprimir'], ['/escolas', 'Escolas, matrículas e IDEB'], ['/populacao', 'Crianças e jovens no município'], ['/saneamento', 'Água e esgoto nas casas dos alunos'], ['/infraestrutura', 'Internet e energia']]],
  ['Sou estudante', 'Para trabalhos de escola: todo gráfico pode ser baixado, com a fonte junto.', [['/comparar', 'Maués e os vizinhos'], ['/guarana', 'O guaraná'], ['/rios', 'Os rios'], ['/queimadas', 'Queimadas'], ['/eleicoes', 'Eleições']]],
  ['Quero acompanhar o dinheiro público', 'Para saber quanto entrou e fazer perguntas à prefeitura e à Câmara.', [['/dinheiro', 'Repasses, emendas e compras'], ['/emendas', 'Para que foi cada emenda'], ['/pedido', 'Pergunte à prefeitura'], ['/metas', 'Metas do país'], ['/orcamento', 'Receita e despesa declaradas']]],
  ['Trabalho na saúde', 'Para situar o território atendido.', [['/saude', 'Unidades, leitos, mortalidade e vacinação'], ['/saneamento', 'Saneamento'], ['/assistencia', 'Famílias de baixa renda'], ['/mapa', 'Comunidades longe do atendimento'], ['/servicos', 'Telefones úteis']]],
  ['Trabalho na roça, no rio ou no comércio', 'Para acompanhar produção, clima e renda.', [['/economia', 'Lavouras, extrativismo, pesca criada e empregos'], ['/chuva', 'Chuva'], ['/rios', 'Nível dos rios'], ['/calendario', 'Calendário de plantio e defeso'], ['/prazos', 'Prazos, como o do seguro-defeso']]],
]

const PALAVRAS: [string, string][] = [
  ['Abstenção', 'Eleitor que podia votar e não foi.'],
  ['Cadastro Único (CadÚnico)', 'Lista do governo com as famílias de baixa renda. Quem está nela pode pedir programas sociais.'],
  ['CNES', 'Cadastro de todos os lugares que atendem a saúde no Brasil.'],
  ['DEC e FEC', 'Quantas horas (DEC) e quantas vezes (FEC), em média, um consumidor ficou sem energia.'],
  ['Emenda parlamentar', 'Parte do dinheiro do governo federal que deputados e senadores escolhem para onde vai.'],
  ['Estimativa', 'Cálculo de um número quando não dá para contar um a um.'],
  ['Extrativismo', 'Tirar da floresta o que ela produz sozinha, como castanha, açaí e óleo de copaíba.'],
  ['FPM', 'Fundo de Participação dos Municípios: parte dos impostos federais que toda prefeitura recebe.'],
  ['Foco de calor', 'Um ponto quente visto pelo satélite. Não é o mesmo que um incêndio.'],
  ['IDEB', 'Nota de 0 a 10 que junta quantos alunos passaram de ano e o que aprenderam em português e matemática.'],
  ['Licitação', 'Disputa para escolher de quem o governo vai comprar. Dispensa e inexigibilidade são compras sem disputa, permitidas em alguns casos.'],
  ['Mortalidade infantil', 'De cada mil bebês que nascem, quantos morrem antes de fazer um ano.'],
  ['PIB', 'A soma de tudo o que foi produzido no município em um ano, em dinheiro.'],
  ['Registro de preços', 'Lista de preços combinados. A prefeitura pode comprar aos poucos, ou não comprar.'],
  ['Saneamento', 'Água para usar em casa, destino do esgoto e do lixo.'],
  ['Taxa por 100 mil', 'Jeito de comparar lugares grandes e pequenos: quantos casos haveria se o lugar tivesse 100 mil moradores.'],
]

export default function Guia() {
  return (
    <div className="texto">
      <h1>Guia</h1>
      <p className="abertura">Por onde começar, e o que significam as palavras difíceis.</p>
      <h2>Comece pelo que você faz</h2>
      {PUBLICOS.map(([titulo, para, paginas]) => (
        <section key={titulo}>
          <h3>{titulo}</h3>
          <p>{para}</p>
          <ul>{paginas.map(([rota, nome]) => <li key={rota}><Link to={rota}>{nome}</Link></li>)}</ul>
        </section>
      ))}
      <h2>Palavras</h2>
      <dl>{PALAVRAS.map(([termo, texto]) => <div key={termo}><dt><strong>{termo}</strong></dt><dd className="explica">{texto}</dd></div>)}</dl>
    </div>
  )
}
