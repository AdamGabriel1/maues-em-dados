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
| Telefones e serviços | Pronta, atualização manual |
| Focos de queimada (INPE, desde 2003) | Pronta |
| API pública em JSON (`/api/v1/`) | Pronta |
| Comparação com Itacoatiara e Parintins | Pronta em população e orçamento |
| Uso offline | Pronto, depois da primeira visita |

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
python scripts/coletar_municipio.py rio       # só uma parte
python scripts/coletar_municipio.py --validar
```

O script lê os links na página do INEP, filtra Maués, valida e grava em `public/data/`:

- `escolas.json`: escolas ativas no último censo.
- `escolas-serie.json`: totais por ano, com o endereço do arquivo original de cada um.

Os ZIP originais não são guardados. O de 2025 tem 537 MB, então a primeira coleta de um ano pode demorar. Para refazer tudo, apague os dois JSON e rode o script.

Se algo falhar, o script termina com erro e não altera os arquivos. Uma variação acima de 15% entre dois anos também interrompe: confira na fonte e, se for real, ajuste `VARIACAO_MAXIMA`.

### Telefones

`public/data/servicos.json` é editado à mão, porque não há uma fonte única. Ao revisar, abra a `url` de cada item, corrija o que mudou e atualize `conferido_em`. Depois de seis meses sem revisão, a página avisa o leitor. Não inclua celular de pessoas nem número sem fonte.

## Publicação

1. Crie no GitHub um repositório público e escolha **GitHub Actions** como origem em **Settings > Pages**.
2. Envie este projeto para a branch `main`. O push já publica.
3. Rode **Actions > Publicar > Run workflow** uma vez, para confirmar que o GitHub consegue acessar o INEP.

O nome do repositório vira a `base` do site automaticamente.

| Gatilho | O que faz |
|---|---|
| Push na `main` | Valida os dados já versionados, testa e publica |
| Dia 5 de cada mês, ou execução manual | Também coleta todas as fontes e registra os dados novos no repositório |
| Todo dia | Coleta só os rios, registra e publica |

A publicação só começa se coleta, validação, testes e build passarem. Caso contrário, o site no ar não muda. Se a `main` exigir pull request, o último job não conseguirá registrar os dados.

## Limitações

- O nível dos rios serve para acompanhamento. Não é alerta de cheia ou seca.
- A estação de Maués (Osório Fonseca, rio Paraconi) não tem sensor automático, e a leitura chega com meses de atraso. Itacoatiara e Parintins são quase em tempo real.
- A chuva é de um único pluviômetro, na cidade, e também chega com meses de atraso. A série da ANA começa em 1980, mas de 1990 a 1998 ele marcou de 30% a 89% do que mediam os vizinhos. Por isso usamos só de 1999 em diante.
- Os telefones foram conferidos nas páginas oficiais, sem ligar para eles.
- Cada régua tem seu próprio zero: não compare o nível de uma cidade com o de outra.
- Os valores do orçamento não são corrigidos pela inflação.
- São contadas só escolas em atividade. Paralisadas e extintas ficam fora.
- Matrícula não é o mesmo que estudante: uma pessoa pode ter mais de uma.
- As escolas informam os próprios dados ao censo.
- As perguntas do censo mudam. Por isso só a internet tem série histórica; os outros itens de estrutura mostram o último ano.
- O número de escolas com internet foi de 84 para 156 entre 2024 e 2025. O valor está na fonte, sem explicação oficial encontrada.
- Não há coordenadas das escolas nos arquivos.
- Se o INEP mudar o formato ou o endereço dos arquivos, a coleta para até o script ser ajustado.

## Dados pessoais

Só entram dados das escolas. Telefones e as tabelas de gestores e docentes não são publicados. A validação recusa qualquer campo fora da lista permitida.

## Licença dos dados

Os dados são do INEP, filtrados e resumidos aqui. Não foi encontrada licença específica dos microdados; o rodapé do site do INEP indica CC BY-ND 3.0. Cite "INEP, Microdados do Censo Escolar" ao reutilizar.

## API

JSON estático, sem chave, liberado para outros sites. O endereço base é `https://adamgabriel1.github.io/maues-em-dados/api/v1/`, e `index.json` lista tudo. É gerada a partir de `public/data` a cada publicação (`scripts/api.mjs`).

## Licença do código

MIT, veja [LICENSE](LICENSE). Os dados seguem a nota acima.
