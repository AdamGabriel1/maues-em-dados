# Maués em Dados

Painel estático com dados públicos de Maués (AM), código IBGE 1302900. React, TypeScript, Vite e Recharts no site; Python na coleta. Sem backend, banco ou chave de API.

Projeto independente, sem vínculo com a Prefeitura ou com o INEP.

## Situação

| Etapa | Estado |
|---|---|
| Escolas (Censo Escolar, desde 2007) | Pronta |
| População (IBGE) | A fazer |
| Orçamento (Siconfi) | A fazer |
| Uso offline e comparação com outros municípios | A fazer |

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
```

O script lê os links na página do INEP, filtra Maués, valida e grava em `public/data/`:

- `escolas.json`: escolas ativas no último censo.
- `escolas-serie.json`: totais por ano, com o endereço do arquivo original de cada um.

Os ZIP originais não são guardados. O de 2025 tem 537 MB, então a primeira coleta de um ano pode demorar. Para refazer tudo, apague os dois JSON e rode o script.

Se algo falhar, o script termina com erro e não altera os arquivos. Uma variação acima de 15% entre dois anos também interrompe: confira na fonte e, se for real, ajuste `VARIACAO_MAXIMA`.

## Publicação

1. Crie no GitHub um repositório público e escolha **GitHub Actions** como origem em **Settings > Pages**.
2. Envie este projeto para a branch `main`. O push já publica.
3. Rode **Actions > Publicar > Run workflow** uma vez, para confirmar que o GitHub consegue acessar o INEP.

O nome do repositório vira a `base` do site automaticamente.

| Gatilho | O que faz |
|---|---|
| Push na `main` | Valida os dados já versionados, testa e publica |
| Dia 5 de cada mês, ou execução manual | Também consulta o INEP e registra os dados novos no repositório |

A publicação só começa se coleta, validação, testes e build passarem. Caso contrário, o site no ar não muda. Se a `main` exigir pull request, o último job não conseguirá registrar os dados.

## Limitações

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
