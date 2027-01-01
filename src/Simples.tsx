/** Cada página explicada com frases curtas e palavras do dia a dia. */
const TEXTOS: Record<string, string[]> = {
  '/': ['Aqui estão números sobre Maués.', 'Todo número diz de onde veio. Você pode conferir.', 'Use o menu lá em cima para escolher um assunto.'],
  '/comparar': ['Aqui Maués aparece ao lado de Itacoatiara e Parintins.', 'Barra maior quer dizer número maior. Nem sempre maior é melhor.'],
  '/mudancas': ['Aqui está o que subiu e o que desceu de um ano para o outro.', 'O número não explica o motivo.'],
  '/boletim': ['As novidades do mês em poucas frases.', 'Você pode copiar o texto ou mandar no WhatsApp.'],
  '/aula': ['Exercícios com números de Maués para fazer na escola.', 'Dá para imprimir com ou sem as respostas.'],
  '/calendario': ['O que plantar e colher em cada mês, e quando é proibido pescar alguns peixes.', 'As regras da pesca mudam. Pergunte ao Ipaam ou à colônia de pescadores.'],
  '/monitor': ['Mostra se os sites do governo de onde vêm os números estão funcionando.'],
  '/metas': ['O que o Brasil prometeu alcançar e onde Maués está.', 'A barra é Maués. O risco vermelho é a meta.'],
  '/cartoes': ['Escolha um assunto e mande a imagem no WhatsApp.'],
  '/mapa': ['Onde ficam as escolas e os postos de saúde.', 'O triângulo é escola longe de atendimento.'],
  '/prazos': ['Datas importantes. Aperte o botão para o celular lembrar você.'],
  '/pedido': ['Você tem direito de perguntar à prefeitura, de graça.', 'Escolha o assunto, copie o texto e envie no Fala.BR.'],
  '/historia': ['Escolha uma escola e veja o que ela tinha em cada ano.'],
  '/votos': ['Veja em que lugares da cidade cada candidatura foi mais votada.', 'Círculo maior quer dizer porcentagem maior.'],
  '/emendas': ['Dinheiro que deputados e senadores mandaram para Maués.', 'Aqui está para que era, e o que a prefeitura disse que fez.'],
  '/guia': ['Se não sabe por onde começar, comece aqui.', 'Também explicamos as palavras difíceis.'],
  '/populacao': ['Quantas pessoas moram em Maués, a idade delas e quantos bebês nascem.', 'O censo conta as pessoas. A estimativa é um cálculo.'],
  '/escolas': ['Quantas escolas e alunos existem, e o que cada escola tem.', 'Você pode procurar uma escola pelo nome.'],
  '/saude': ['Onde tem atendimento, quantas equipes visitam as famílias e como vão os bebês e as vacinas.', 'Para ser atendido, procure a unidade de saúde.'],
  '/assistencia': ['Quantas famílias estão no cadastro do governo e quantas recebem o Bolsa Família.'],
  '/economia': ['O que Maués produz, o que a floresta e a roça dão e quantas pessoas têm emprego.', 'Admissão é quando alguém é contratado. Desligamento é quando sai do emprego.'],
  '/orcamento': ['Quanto dinheiro a prefeitura recebeu, de onde veio e em que foi gasto.'],
  '/dinheiro': ['Quanto dinheiro o governo do Brasil mandou para a prefeitura e para que serve.', 'Também mostra o que a prefeitura quis comprar. Isso não quer dizer que já pagou.'],
  '/guarana': ['Quanto guaraná se colhe e em que época se faz cada trabalho.'],
  '/saneamento': ['De onde vem a água das casas e para onde vão o esgoto e o lixo.'],
  '/infraestrutura': ['Quantas horas faltou luz, quem tem internet e quantos veículos existem.'],
  '/eleicoes': ['Quantas pessoas votaram e quantos votos teve cada candidatura para prefeito.'],
  '/servicos': ['Telefones para pedir ajuda ou resolver problemas.'],
  '/rios': ['A altura do rio hoje, comparada com outros anos.', 'Isto não é aviso de enchente. Em caso de perigo, procure a Defesa Civil.'],
  '/chuva': ['Quanto choveu na cidade em cada mês.'],
  '/queimadas': ['Quantos pontos de fogo o satélite viu.', 'Um ponto não quer dizer um incêndio.'],
  '/fontes': ['De onde tiramos cada número e o que ele não mostra.'],
}

export default function Simples({ rota }: { rota: string }) {
  const frases = TEXTOS[rota]
  return frases ? (
    <details key={rota} className="simples">
      <summary>Explicação em palavras simples</summary>
      {frases.map((f) => <p key={f}>{f}</p>)}
    </details>
  ) : null
}
