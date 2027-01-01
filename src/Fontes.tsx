import { EMBRAPA_CULTURAS, MPA_DEFESOS } from './calendario.ts'
import { data, type Dados } from './dados.ts'

export default function Fontes({ escolas, serie, populacao, orcamento, rio, queimadas, chuva, guarana, servicos, nascimentos, saneamento, economia, ideb, mortalidade, vacinacao, saude_rede, emprego, assistencia, eleicoes, energia, seguranca, infraestrutura, vizinhos, caged, repasses, compras, locais }: Dados) {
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

      <h3>IDEB</h3>
      <p>
        As notas vêm das <a href={ideb.meta.url}>planilhas por município do INEP</a>, edição de {ideb.meta.ano_referencia}. Mostramos a
        rede pública e, na tabela, cada rede de Maués. Onde o INEP não divulgou nota, o ano fica sem valor.
      </p>

      <h2>Saúde</h2>
      <p>
        A <a href={mortalidade.meta.url}>mortalidade infantil</a> é calculada pelo Ministério da Saúde e publicada pelo IBGE. A{' '}
        <a href={vacinacao.meta.url}>cobertura vacinal</a> vem do TabNet do DataSUS e termina em 2022: a partir de 2023 o registro mudou
        de sistema, e os dois não são comparados aqui.
      </p>

      <h2>População</h2>
      <p>
        Usamos os <a href={populacao.meta.url}>censos e as estimativas do IBGE</a>. O censo conta as pessoas; a estimativa é uma
        projeção para os anos sem censo. Conferimos se as faixas de idade somam o total do censo.
      </p>

      <h2>Nascimentos</h2>
      <p>
        Vêm das <a href={nascimentos.meta.url}>Estatísticas do Registro Civil do IBGE</a>, pelo lugar onde a mãe mora. A porcentagem de
        mães com menos de 20 anos não conta os registros sem idade informada. Antes de 2021 os números de Maués oscilam demais (5% em
        2020, 25% em 2021), e por isso ficam fora.
      </p>

      <h2>Saneamento</h2>
      <p>
        Vem do <a href={saneamento.meta.url}>Censo Demográfico de 2022</a>. Agrupamos as respostas do IBGE: no abastecimento de água, o
        que não vem principalmente da rede é somado pela forma usada, tenha o domicílio ligação à rede ou não.
      </p>

      <h2>Economia</h2>
      <p>
        O <a href={economia.meta.url}>PIB municipal</a>, as lavouras, os rebanhos, o extrativismo e a criação de peixes são estimativas do IBGE. O PIB por setor sai anos depois
        do total. Abacaxi e coco são contados em mil frutos. A pesca em rios e lagos não aparece nessas pesquisas.
      </p>

      <h2>Orçamento</h2>
      <p>
        Usamos a Declaração de Contas Anuais que as prefeituras enviam ao <a href={orcamento.meta.url}>Siconfi</a>, do Tesouro
        Nacional. A despesa é a liquidada, ou seja, o serviço já foi prestado ou o bem foi entregue. Só entram anos em que a soma das áreas bate com o total declarado.
      </p>
      <ul>
        <li>A receita já desconta as deduções, como a do Fundeb.</li>
        <li>Pagamentos entre órgãos da própria prefeitura (intraorçamentários) ficam fora, para não contar duas vezes.</li>
        <li>Os valores não foram corrigidos pela inflação.</li>
        {orcamento.ausencias.map((a) => <li key={a}>Ficou fora: {a}.</li>)}
      </ul>

      <h2>Repasses, emendas e compras</h2>
      <p>
        Os repasses e as emendas vêm do <a href={repasses.meta.url}>Portal da Transparência</a> do governo federal; as compras, do
        {' '}<a href={compras.meta.url}>PNCP</a>, onde a prefeitura publica suas compras.
      </p>
      <ul>
        <li>A fonte também lista pessoas, comércios e órgãos estaduais da cidade. Contamos só os órgãos municipais.</li>
        <li>Estes números não batem com a receita do Siconfi: lá entram também o dinheiro do estado e o que a prefeitura arrecada, e as regras de registro são outras.</li>
        <li>As compras começam em 2024, quando a lei nova passou a valer sozinha, e naquele ano a prefeitura publicou poucas. Se a prefeitura não publicou no PNCP, a compra não aparece aqui.</li>
        <li>Só entram compras feitas com o CNPJ da prefeitura. O SAAE e a Câmara têm outros.</li>
      </ul>

      <h2>Escola por escola, votos e emendas</h2>
      <p>
        O histórico das escolas junta os censos desde 2007. Cada ano só conta a pergunta que foi respondida. Banheiro soma as versões antigas da pergunta.
      </p>
      <p>
        Os votos vêm do arquivo de votação por seção do TSE. Conferimos o total do primeiro lugar para prefeito com o resultado oficial do município.
      </p>
      <p>
        Nas emendas, juntamos o TransfereGov e o Portal da Transparência. Deixamos de fora o texto livre que a prefeitura escreve no plano de trabalho, porque
        ele pode citar pessoas. Ele está na fonte.
      </p>

      <h2>Mapa, metas e prazos</h2>
      <p>
        O Censo Escolar não publica a localização das escolas. Usamos a base do <a href={locais.meta.url}>geobr, do Ipea</a>, de 2023, e as coordenadas que as
        unidades de saúde informam ao CNES. Pontos fora do contorno do município são descartados. A distância é em linha reta.
      </p>
      <p>As metas e os prazos foram copiados à mão das leis e dos avisos oficiais, ligados em cada item. As datas de matrícula precisam ser trocadas todo mês de dezembro.</p>

      <h2>Rios</h2>
      <p>
        Usamos as estações da <a href={rio.meta.url}>rede hidrometeorológica da ANA</a>. Juntamos a leitura da régua feita por
        observador com a do sensor automático, depois de conferir que as duas batem nos dias em comum.
      </p>
      <ul>
        <li>A faixa histórica usa todos os anos anteriores disponíveis, com pelo menos 15 medições para cada dia.</li>
        <li>As leituras recentes são preliminares e a ANA pode corrigi-las.</li>
        <li>Em Maués não há sensor automático ativo no nosso levantamento. A leitura da régua de Osório Fonseca chega com meses de atraso.</li>
      </ul>

      <h2>Chuva</h2>
      <p>
        Usamos o pluviômetro {chuva.estacao.codigo} da <a href={chuva.meta.url}>rede da ANA</a>, na cidade de Maués. Somamos os dias de
        cada mês.
      </p>
      <ul>
        <li>Se faltou medição em um dia, o mês fica sem total, e o ano também. Nada é estimado.</li>
        <li>Começamos em 1999. De 1990 a 1998 este pluviômetro marcou bem menos que os outros do município, sinal de defeito.</li>
        <li>Um pluviômetro mede um ponto. Pode chover na cidade e não nas comunidades, e o contrário.</li>
        <li>As leituras chegam com meses de atraso, e a ANA pode corrigir as mais recentes.</li>
      </ul>

      <h2>Guaraná</h2>
      <p>
        A produção vem da <a href={guarana.meta.url}>Produção Agrícola Municipal do IBGE</a>. São estimativas feitas com técnicos e
        produtores locais, não uma contagem. O calendário é da Embrapa.
      </p>

      <h2>Telefones</h2>
      <p>
        Cada item traz a sua fonte. Consultamos as páginas em {data(servicos.conferido_em)}, sem ligar para os números. Deixamos fora os
        celulares que o portal da prefeitura mostra junto do nome de pessoas.
      </p>

      <h2>Queimadas</h2>
      <p>
        Usamos os focos do <a href={queimadas.meta.url}>Programa Queimadas do INPE</a>, só do satélite de referência (AQUA, passagem
        da tarde), que o INPE usa para comparar anos.
      </p>
      <ul>
        <li>Um foco é um ponto de calor visto pelo satélite. Não é o número de incêndios nem a área queimada.</li>
        <li>Fumaça, nuvens e fogo pequeno ou fora do horário de passagem escapam.</li>
        <li>O AQUA está no fim da vida útil e sua órbita vem mudando. Leia os anos mais recentes com cautela.</li>
      </ul>

      <h2>Calendário</h2>
      <p>
        As épocas de plantio e colheita são do <a href={EMBRAPA_CULTURAS}>Calendário Agrícola da Embrapa</a> para o Amazonas, de 2005. O defeso
        vem da <a href={MPA_DEFESOS}>tabela do Ministério da Pesca</a>, copiada à mão: não é atualizada sozinha.
      </p>

      <h2>Fontes acrescentadas</h2>
      <ul>
        {([
          [saude_rede.meta, 'Estabelecimentos, leitos e equipes de atenção primária (e-Gestor). Telefones, e-mails e nomes de consultórios particulares ficam fora.'],
          [emprego.meta, 'Só quem trabalha em empresas e órgãos com CNPJ.'],
          [assistencia.meta, 'Números mensais; mostramos o último mês de cada ano.'],
          [eleicoes.meta, 'Somamos as zonas eleitorais. Nomes de urna e partidos como vieram.'],
          [energia.meta, 'Médias do conjunto elétrico, que vai além de Maués.'],
          [seguranca.meta, 'Homicídios calculados pelo Atlas a partir dos registros de óbito.'],
          [infraestrutura.meta, 'Frota registrada, internet em casa no Censo e densidade de acessos da Anatel.'],
          [caged.meta, 'Somamos declarações no prazo e fora dele e descontamos as exclusões. A série começa em 2025.'],
          [vizinhos.meta, 'Resumo das escolas de Itacoatiara e Parintins, contado do mesmo jeito que o de Maués.'],
        ] as const).map(([meta, nota]) => <li key={meta.fonte}><a href={meta.url}>{meta.fonte}</a> ({meta.ano_referencia}). {nota}</li>)}
      </ul>
      <h2 id="api">API</h2>
      <p>
        Os mesmos dados em JSON, sem chave e com acesso liberado para outros sites. Comece pelo <a href={`${base}api/v1/index.json`}>índice</a>.
        Os endereços com <code>v1</code> mantêm o formato; mudanças que quebrem programas vão para <code>v2</code>. Há também o{' '}
        <a href={`${base}api/v1/historico.json`}>histórico anual de tudo</a> (<a href={`${base}api/v1/historico.csv`}>em CSV</a>) e o formato de cada arquivo em{' '}
        <a href={`${base}api/v1/index.json`}>JSON Schema</a>, listado no índice.
      </p>

      <h2>Arquivos</h2>
      <ul>
        <li><a href={`${base}data/escolas.json`}>Escolas em {escolas.meta.ano_referencia} (JSON)</a></li>
        <li><a href={`${base}data/escolas-serie.json`}>Totais por ano (JSON)</a></li>
        <li><a href={`${base}data/populacao.json`}>População (JSON)</a></li>
        <li><a href={`${base}data/orcamento.json`}>Orçamento (JSON)</a></li>
        <li><a href={`${base}data/rio.json`}>Rios (JSON)</a></li>
        <li><a href={`${base}data/chuva.json`}>Chuva (JSON)</a></li>
        <li><a href={`${base}data/guarana.json`}>Guaraná (JSON)</a></li>
        <li><a href={`${base}data/servicos.json`}>Telefones (JSON)</a></li>
        <li><a href={`${base}data/queimadas.json`}>Queimadas (JSON)</a></li>
        <li><a href={`${base}data/nascimentos.json`}>Nascimentos (JSON)</a></li>
        <li><a href={`${base}data/saneamento.json`}>Saneamento (JSON)</a></li>
        <li><a href={`${base}data/economia.json`}>Economia (JSON)</a></li>
        <li><a href={`${base}data/ideb.json`}>IDEB (JSON)</a></li>
        <li><a href={`${base}data/mortalidade.json`}>Mortalidade infantil (JSON)</a></li>
        <li><a href={`${base}data/vacinacao.json`}>Vacinação (JSON)</a></li>
        {[['saude_rede', 'Rede de saúde'], ['emprego', 'Emprego'], ['assistencia', 'Assistência social'], ['eleicoes', 'Eleições'], ['energia', 'Energia'],
          ['seguranca', 'Homicídios'], ['infraestrutura', 'Veículos e internet'], ['vizinhos', 'Escolas dos vizinhos'], ['caged', 'Admissões e demissões'], ['repasses', 'Repasses e emendas'], ['compras', 'Compras da prefeitura'], ['locais', 'Mapa das escolas e da saúde'], ['monitor', 'Verificação das fontes']].map(([arquivo, nome]) => (
          <li key={arquivo}><a href={`${base}data/${arquivo}.json`}>{nome} (JSON)</a></li>
        ))}
      </ul>
      <h3>Arquivos originais do Censo Escolar</h3>
      <ul className="anos">
        {serie.dados.map((d) => <li key={d.ano}><a href={d.origem.url}>{d.ano}</a>, coletado em {data(d.origem.coletado_em)}</li>)}
      </ul>
    </div>
  )
}
