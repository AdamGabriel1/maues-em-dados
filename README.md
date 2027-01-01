# Maués em Dados

Painel estático com dados públicos de Maués (AM), código IBGE 1302900. React, TypeScript, Vite e Recharts no site; Python na coleta. Sem backend, banco ou chave de API.

Projeto independente, sem vínculo com a Prefeitura ou com o INEP.

## Situação

| Etapa | Estado |
|---|---|
| Escolas (Censo Escolar, desde 2007) | Pronta |
| População (IBGE, desde 1970) | Pronta |
| Orçamento (Siconfi, desde 2014) | Pronta |
| Nível dos rios (ANA) | Pronta |
| Chuva (ANA, desde 1999) | Pronta |
| Guaraná (IBGE, desde 1981) e calendário de cultivo (Embrapa) | Pronta |
| Nascimentos e mães adolescentes (IBGE, desde 2021) | Pronta |
| Água, esgoto e lixo (Censo 2022) | Pronta |
| PIB (desde 2002), lavouras e rebanhos (IBGE) | Pronta |
| IDEB por etapa e rede (INEP, desde 2005) | Pronta |
| Mortalidade infantil (DataSUS, desde 2006) | Pronta |
| Vacinação de crianças (DataSUS, 2013 a 2022) | Encerrada na fonte em 2022 |
| Telefones e serviços | Pronta, atualização manual |
| Focos de queimada (INPE, desde 2003) | Pronta |
| API pública em JSON (`/api/v1/`) | Pronta |
| Comparação com Itacoatiara e Parintins | Pronta, com página própria |
| Estabelecimentos de saúde e leitos (CNES) | Pronta |
| Emprego formal (IBGE, desde 2022) | Pronta |
| Admissões e demissões por mês (Novo CAGED, desde 2025) | Pronta |
| Equipes de saúde da família (e-Gestor, desde 2021) | Pronta |
| Internet fixa e celular (Anatel) | Pronta |
| Menu por tema e explicação em palavras simples | Prontos |
| CadÚnico e Bolsa Família (MDS) | Pronta |
| Eleições (TSE, desde 2008) | Pronta |
| Horas sem energia (ANEEL, desde 2020) | Pronta |
| Homicídios (Atlas da Violência) | Pronta |
| Veículos e internet em casa (IBGE) | Pronta |
| Extrativismo e peixe de criação (IBGE) | Pronta |
| Repasses federais e emendas (Portal da Transparência, desde 2022) | Pronta |
| Compras da prefeitura (PNCP, desde 2024) | Pronta |
| Receita da prefeitura por origem (desde 2018) | Pronta |
| Páginas "O que mudou" e "Guia", download em PNG e aviso de dado velho | Prontos |
| Boletim do mês, com texto para WhatsApp e PNG | Pronto |
| Exercícios para sala de aula, com respostas calculadas | Prontos |
| Calendário de plantio, colheita e defeso | Pronto, defeso com atualização manual |
| Monitor das fontes (um registro por dia) | Pronto |
| Prazos com lembrete para a agenda | Pronto, matrículas com atualização manual em dezembro |
| Metas do país comparadas com Maués | Prontas |
| Pedido de informação à prefeitura (Fala.BR) | Pronto |
| Cartões em imagem para WhatsApp | Prontos |
| Mapa das escolas e das unidades de saúde | Pronto |
| História de cada escola, ano a ano | Pronta |
| Votos por local de votação e seção, com mapa | Prontos |
| Finalidade e execução declarada das emendas | Pronta |
| Duração das coletas e execuções do GitHub | Prontas, no Monitor |
| Imagens das páginas para redes sociais | `npm run capturas` |
| Uso offline e instalação como aplicativo | Pronto, depois da primeira visita |
| Tema escuro (segue o aparelho), impressão e link para uma busca de escolas | Pronto |

## Como rodar

Requer Node 22.18 ou mais novo e Python 3.11 ou mais novo.

```sh
npm ci
npm run dev        # abre em http://localhost:5173/maues-em-dados/
```

Testes e versão final:

```sh
python -m unittest discover tests
npm test
npm run build
```

## Como atualizar os dados

```sh
python scripts/coletar_escolas.py             # baixa do INEP só os anos que mudaram
python scripts/coletar_escolas.py --validar   # confere os JSON, sem internet

python scripts/coletar_municipio.py           # tudo menos escolas (a primeira coleta de focos baixa cerca de 800 MB)
python scripts/coletar_municipio.py rio       # só uma parte; o IDEB (ideb) baixa cerca de 60 MB
python scripts/coletar_municipio.py --validar
python scripts/verificar_fontes.py            # só confere se as fontes respondem
python scripts/verificar_fontes.py --gravar   # também registra o dia na página Monitor
```

O CAGED precisa do `7z` (ou `bsdtar`). O FTP do Ministério do Trabalho é lento: cada mês leva uns 4 minutos, e só os meses novos são baixados.

O script lê os links na página do INEP, filtra Maués, valida e grava em `public/data/`:

- `escolas.json`: escolas ativas no último censo.
- `escolas-serie.json`: totais por ano, com o endereço do arquivo original de cada um.

Os ZIP originais não são guardados. O de 2025 tem 537 MB, então a primeira coleta de um ano pode demorar. Para refazer tudo, apague os dois JSON e rode o script.

No Censo Escolar, se algo falhar, o script termina com erro e não altera os arquivos. Nas demais fontes, cada uma é independente: a que falhar fica como estava, as outras são atualizadas e o script termina com erro dizendo quais falharam. Uma variação acima de 15% entre dois anos também interrompe: confira na fonte e, se for real, ajuste `VARIACAO_MAXIMA`.

### Telefones

`public/data/servicos.json` é editado à mão, porque não há uma fonte única. Ao revisar, abra a `url` de cada item, corrija o que mudou e atualize `conferido_em`. Depois de seis meses sem revisão, a página avisa o leitor. Não inclua celular de pessoas nem número sem fonte.

### Calendário e defeso

As épocas de plantio e os períodos de defeso ficam em `src/calendario.ts`, copiados à mão das fontes. Confira a tabela do Ministério da Pesca antes de cada outubro e atualize a data de consulta em `src/Calendario.tsx`.

## Publicação

1. Crie no GitHub um repositório público e escolha **GitHub Actions** como origem em **Settings > Pages**.
2. Envie este projeto para a branch `main`. O push já publica.
3. Rode **Actions > Publicar > Run workflow** uma vez, para confirmar que o GitHub consegue acessar o INEP.

O nome do repositório vira a `base` do site automaticamente.

| Gatilho | O que faz |
|---|---|
| Pull request | Valida os dados, testa e monta o site, sem publicar |
| Push na `main` | Valida os dados já versionados, testa e publica |
| Dia 5 de cada mês, ou execução manual | Também coleta todas as fontes e registra os dados novos no repositório |
| Todo dia | Coleta só os rios, anota quais fontes respondem, registra e publica |
| Toda segunda | Só confere se as fontes respondem (`Fontes`) |

A publicação só começa se validação, testes e build passarem. Caso contrário, o site no ar não muda.

Se a coleta de uma fonte falhar, o que deu certo é publicado mesmo assim, com os dados anteriores da fonte que falhou, e o job **avisar** marca a execução como falha para o GitHub notificar. A página mostra a data de coleta de cada fonte.

Se a `main` exigir pull request, o job `registrar` não conseguirá guardar os dados.

## Limitações

- O nível dos rios serve para acompanhamento. Não é alerta de cheia ou seca.
- A estação de Maués (Osório Fonseca, rio Paraconi) não tem sensor automático, e a leitura chega com meses de atraso. Itacoatiara e Parintins são quase em tempo real.
- A chuva é de um único pluviômetro, na cidade, e também chega com meses de atraso. A série da ANA começa em 1980, mas de 1990 a 1998 ele marcou de 30% a 89% do que mediam os vizinhos. Por isso usamos só de 1999 em diante.
- Os telefones foram conferidos nas páginas oficiais, sem ligar para eles.
- Cada régua tem seu próprio zero: não compare o nível de uma cidade com o de outra.
- Os valores do orçamento e do PIB não são corrigidos pela inflação.
- Os nascimentos começam em 2021: antes disso, a idade das mães em Maués oscila demais (5% com menos de 20 anos em 2020, 25% em 2021).
- A vacinação termina em 2022. Dali em diante o Ministério da Saúde publica em painéis sem exportação automática.
- A mortalidade infantil de um município pequeno oscila muito de um ano para outro, e o ano mais recente pode ser revisado.
- O IDEB mede aprovação e provas de português e matemática, não a qualidade inteira de uma escola.
- A pesca em rios e lagos não é medida: há só extrativismo vegetal e peixe de criação.
- Emprego conta só quem trabalha em empresas e órgãos com CNPJ.
- As horas sem energia são a média do conjunto elétrico, maior que o município.
- Os homicídios municipais do Atlas da Violência chegam com alguns anos de atraso.
- O CAGED começa em 2025 e só conta carteira assinada. Meses já baixados não são baixados de novo; para pegar correções da fonte, apague `caged.json`.
- A Anatel publica zero para o celular em Maués de 2023 a 2025. Esses anos ficam sem dado.
- Quedas de mais de 50% no último ano de uma série geram só um aviso na coleta, não impedem a publicação.
- Saneamento é o retrato do Censo de 2022.
- São contadas só escolas em atividade. Paralisadas e extintas ficam fora.
- Matrícula não é o mesmo que estudante: uma pessoa pode ter mais de uma.
- As escolas informam os próprios dados ao censo.
- As perguntas do censo mudam. Por isso só a internet tem série histórica; os outros itens de estrutura mostram o último ano.
- O número de escolas com internet foi de 84 para 156 entre 2024 e 2025. O valor está na fonte, sem explicação oficial encontrada.
- Não há coordenadas das escolas nos arquivos.
- Se o INEP mudar o formato ou o endereço dos arquivos, a coleta para até o script ser ajustado.

## Estrutura

```
src/        o site (uma página por arquivo; dados.ts tem os tipos e as contas)
scripts/    coleta (Python, só biblioteca padrão) e geração da API
public/     dados em JSON, ícones e o service worker
tests/      testes da coleta; os do site ficam em src/dados.test.ts
```

Para acrescentar uma fonte: escreva `coletar_x` e `validar_x` em `scripts/coletar_municipio.py`, registre em `PARTES`, carregue o JSON em `src/main.tsx`, crie a página e inclua o arquivo em `scripts/api.mjs` e em "Fontes".

## Dados pessoais

Das escolas só entram dados da própria escola: telefones e as tabelas de gestores e docentes não são publicados, e a validação recusa qualquer campo fora da lista permitida. Na saúde, telefones, e-mails e o nome e endereço de unidades particulares ficam de fora. Nas eleições entram os nomes de urna de quem se candidatou a prefeito, como no resultado oficial.

## Licença dos dados

Os dados de escolas são do INEP, filtrados e resumidos aqui; as demais fontes estão na página "Fontes e método". Não foi encontrada licença específica dos microdados; o rodapé do site do INEP indica CC BY-ND 3.0. Cite "INEP, Microdados do Censo Escolar" ao reutilizar.

## API

JSON estático, sem chave, liberado para outros sites. O endereço base é `https://adamgabriel1.github.io/maues-em-dados/api/v1/`, e `index.json` lista tudo. É gerada a partir de `public/data` a cada publicação (`scripts/api.mjs`). Inclui `historico.json` e `historico.csv`, com todas as séries anuais, e um JSON Schema de cada recurso em `schema/`.

## Licença do código

MIT, veja [LICENSE](LICENSE). Os dados seguem a nota acima.
