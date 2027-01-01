"""Baixa o Censo Escolar (INEP), filtra Maués, valida e gera os JSON do painel.

  python scripts/coletar_escolas.py             coleta o que mudou no INEP
  python scripts/coletar_escolas.py --validar   só confere os JSON já gerados

Usa apenas a biblioteca padrão. Qualquer erro sai com código 1 e sem gravar nada.
"""
import csv
import io
import json
import re
import sys
import tempfile
import time
import urllib.request
import zipfile
from datetime import date
from pathlib import Path

MUNICIPIO = "1302900"
ANO_INICIAL, ANO_MINIMO_FINAL = 2007, 2025
PAGINA = "https://www.gov.br/inep/pt-br/acesso-a-informacao/dados-abertos/microdados/censo-escolar"
FONTE = "INEP, Microdados do Censo Escolar da Educação Básica"
DESTINO = Path(__file__).parent.parent / "public" / "data"

REDE = {"1": "Federal", "2": "Estadual", "3": "Municipal", "4": "Privada"}
ZONA = {"1": "Urbana", "2": "Rural"}
ATIVA = "1"
TERRA_INDIGENA = "2"
ETAPAS = {"infantil": "QT_MAT_INF", "fundamental": "QT_MAT_FUND", "medio": "QT_MAT_MED", "eja": "QT_MAT_EJA"}
INFRA = {
    "internet": "IN_INTERNET", "agua_potavel": "IN_AGUA_POTAVEL", "energia_rede": "IN_ENERGIA_REDE_PUBLICA",
    "biblioteca": "IN_BIBLIOTECA", "quadra": "IN_QUADRA_ESPORTES", "informatica": "IN_LABORATORIO_INFORMATICA",
}
# Para o histórico por escola: pergunta do censo e se ela vem negada ("não tem água").
# Banheiro mudou de nome: antes era "dentro" e "fora" do prédio.
ITENS = {
    "internet": (["IN_INTERNET"], False), "agua": (["IN_AGUA_INEXISTENTE"], True), "energia": (["IN_ENERGIA_INEXISTENTE"], True),
    "esgoto": (["IN_ESGOTO_INEXISTENTE"], True), "banheiro": (["IN_BANHEIRO", "IN_BANHEIRO_DENTRO_PREDIO", "IN_BANHEIRO_FORA_PREDIO"], False),
    "biblioteca": (["IN_BIBLIOTECA"], False), "quadra": (["IN_QUADRA_ESPORTES"], False), "informatica": (["IN_LABORATORIO_INFORMATICA"], False),
}
CAMPOS_META = {"fonte", "url", "ano_referencia", "coletado_em", "verificado_em"}
CAMPOS_ESCOLA = {"codigo", "nome", "rede", "zona", "terra_indigena", "matriculas", "etapas", "infra"}
VARIACAO_MAXIMA = 0.15  # a maior entre 2007 e 2025 foi 8,4%


class ErroDados(Exception):
    pass


def exigir(condicao, mensagem):
    if not condicao:
        raise ErroDados(mensagem)


# ---------- acesso ao INEP ----------

def abrir(url, metodo="GET"):
    pedido = urllib.request.Request(url, method=metodo, headers={"User-Agent": "maues-em-dados"})
    for tentativa in range(3):
        try:
            return urllib.request.urlopen(pedido, timeout=60)
        except OSError as erro:
            if tentativa == 2:
                raise ErroDados(f"não foi possível acessar {url}: {erro}") from erro
            time.sleep(5 * (tentativa + 1))


def extrair_links(html):
    achados = re.finditer(
        r'https://download\.inep\.gov\.br/dados_abertos/microdados_censo_escolar_(\d{4})_?\.zip', html)
    links = {int(m[1]): m[0] for m in achados if int(m[1]) >= ANO_INICIAL}
    ultimo = max([ANO_MINIMO_FINAL, *links])
    faltam = [a for a in range(ANO_INICIAL, ultimo + 1) if a not in links]
    exigir(not faltam, f"a página do INEP não lista os anos {faltam}")
    return dict(sorted(links.items()))


def listar_links():
    with abrir(PAGINA) as resposta:
        return extrair_links(resposta.read().decode("utf-8", "replace"))


def versao_do_arquivo(url):
    """Data e tamanho informados pelo servidor: mudam quando o INEP republica o ano."""
    with abrir(url, "HEAD") as r:
        return f'{r.headers["Last-Modified"]} / {r.headers["Content-Length"]}'


def baixar(url):
    """Arquivo inteiro. O servidor do INEP às vezes corta no meio: recomeça até 4 vezes."""
    arquivo = tempfile.TemporaryFile()
    for tentativa in range(4):
        arquivo.seek(0)
        arquivo.truncate()
        try:
            with abrir(url) as resposta:
                esperado = int(resposta.headers["Content-Length"])
                while bloco := resposta.read(1 << 20):
                    arquivo.write(bloco)
            exigir(arquivo.tell() == esperado, f"download incompleto: {url}")
            arquivo.seek(0)
            return arquivo
        except (OSError, ErroDados) as erro:
            if tentativa == 3:
                arquivo.close()
                raise ErroDados(f"download interrompido: {url}: {erro}") from erro
            time.sleep(5 * (tentativa + 1))


# ---------- leitura e limpeza ----------

def ler_csv(z, trecho, municipio=MUNICIPIO):
    nomes = [n for n in z.namelist() if trecho in n.lower() and n.lower().endswith(".csv")]
    exigir(len(nomes) == 1, f"esperava um CSV '{trecho}' no ZIP, achei {nomes}")
    with z.open(nomes[0]) as bruto:
        leitor = csv.reader(io.TextIOWrapper(bruto, "latin-1", newline=""), delimiter=";")
        colunas = next(leitor)
        exigir("CO_MUNICIPIO" in colunas, f"{nomes[0]} não tem CO_MUNICIPIO")
        i = colunas.index("CO_MUNICIPIO")
        return [dict(zip(colunas, l, strict=True)) for l in leitor if l[i] == municipio]


def ler_zip(arquivo, municipio=MUNICIPIO):
    """Até 2024 há um CSV por ano; desde 2025, tabelas ligadas por CO_ENTIDADE."""
    with zipfile.ZipFile(arquivo) as z:
        if any("tabela_escola" in n.lower() for n in z.namelist()):
            matriculas = {m["CO_ENTIDADE"]: m for m in ler_csv(z, "tabela_matricula", municipio)}
            return [{**matriculas.get(e["CO_ENTIDADE"], {}), **e} for e in ler_csv(z, "tabela_escola", municipio)]
        return ler_csv(z, "microdados_ed_basica", municipio)


def limpar(linha, ano, municipio="Maués"):
    onde = f'{ano}, escola {linha.get("CO_ENTIDADE")}'

    def valor(coluna):
        exigir(coluna in linha, f"{onde}: falta a coluna {coluna}")
        return linha[coluna].strip()

    def quantidade(coluna):
        exigir(re.fullmatch(r"\d+", valor(coluna)), f"{onde}: {coluna}={valor(coluna)!r}")
        return int(valor(coluna))

    def categoria(coluna, opcoes):
        exigir(valor(coluna) in opcoes, f"{onde}: {coluna}={valor(coluna)!r}")
        return opcoes[valor(coluna)]

    exigir(valor("NU_ANO_CENSO") == str(ano), f"{onde}: ano do arquivo é {valor('NU_ANO_CENSO')}")
    exigir(valor("NO_MUNICIPIO") == municipio, f"{onde}: município é {valor('NO_MUNICIPIO')}")
    nome = " ".join(valor("NO_ENTIDADE").split())
    exigir(nome, f"{onde}: sem nome")
    sim_nao = {"0": False, "1": True, "": None}
    escola = {
        "codigo": valor("CO_ENTIDADE"),
        "nome": nome,
        "rede": categoria("TP_DEPENDENCIA", REDE),
        "zona": categoria("TP_LOCALIZACAO", ZONA),
        "terra_indigena": linha.get("TP_LOCALIZACAO_DIFERENCIADA") == TERRA_INDIGENA,
        "matriculas": quantidade("QT_MAT_BAS"),
        "etapas": {k: quantidade(coluna) for k, coluna in ETAPAS.items()},
        # nem toda pergunta existia em todos os anos: ausente fica nulo, nunca zero
        "infra": {k: categoria(coluna, sim_nao) if coluna in linha else None for k, coluna in INFRA.items()},
    }
    exigir(sum(escola["etapas"].values()) <= escola["matriculas"], f"{onde}: etapas somam mais que o total")
    return escola


def escolas_ativas(linhas, ano, municipio="Maués"):
    escolas = [limpar(l, ano, municipio) for l in linhas if l["TP_SITUACAO_FUNCIONAMENTO"].strip() == ATIVA]
    exigir(len({e["codigo"] for e in escolas}) == len(escolas), f"{ano}: código de escola repetido")
    return sorted(escolas, key=lambda e: e["nome"])


def resumir(escolas, ano):
    return {
        "ano": ano,
        "escolas": len(escolas),
        "matriculas": sum(e["matriculas"] for e in escolas),
        "etapas": {k: sum(e["etapas"][k] for e in escolas) for k in ETAPAS},
        "com_internet": sum(e["infra"]["internet"] is True for e in escolas),
        "rurais": sum(e["zona"] == "Rural" for e in escolas),
    }


def sinais(linha):
    """Um caractere por item: 1 tem, 0 não tem, - a pergunta não foi feita ou ficou sem resposta."""
    saida = ""
    for colunas, negada in ITENS.values():
        valores = {linha.get(c, "").strip() for c in colunas} & {"0", "1"}
        saida += "-" if not valores else str(int(("1" in valores) != negada))
    return saida


def historico_do_ano(linhas):
    return {l["CO_ENTIDADE"].strip(): [int(l["QT_MAT_BAS"]), sinais(l)] for l in linhas if l["TP_SITUACAO_FUNCIONAMENTO"].strip() == ATIVA}


def validar_historico(historico, serie):
    exigir(historico["itens"] == list(ITENS), "histórico: itens mudaram")
    exigir(list(historico["anos"]) == [str(d["ano"]) for d in serie["dados"]], "histórico: anos diferentes da série")
    for d in serie["dados"]:
        escolas = historico["anos"][str(d["ano"])]
        exigir((len(escolas), sum(m for m, _ in escolas.values())) == (d["escolas"], d["matriculas"]), f'histórico {d["ano"]}: não bate com a série')
        exigir(set(escolas) <= set(historico["nomes"]), f'histórico {d["ano"]}: escola sem nome')


def registrar_coleta(nome, segundos, deu_certo, destino=DESTINO):
    """Anota duração e resultado de cada coleta, para a página do monitor. Guarda as 12 últimas de cada parte."""
    arquivo = destino / "coletas.json"
    partes = (ler_json(arquivo) or {"partes": {}})["partes"]
    partes[nome] = [*partes.get(nome, []), [date.today().isoformat(), round(segundos), deu_certo]][-12:]
    arquivo.write_text(json.dumps({"partes": dict(sorted(partes.items()))}, separators=(",", ":")) + "\n", "utf-8")


# ---------- validação e gravação ----------

def validar_saida(escolas, serie):
    for doc in (escolas, serie):
        exigir(CAMPOS_META <= set(doc["meta"]) and all(doc["meta"][k] for k in CAMPOS_META), "meta incompleta")
    dados, anos = serie["dados"], [d["ano"] for d in serie["dados"]]
    exigir(anos == list(range(ANO_INICIAL, max(anos, default=0) + 1)) and anos[-1] >= ANO_MINIMO_FINAL,
           f"série com anos faltando: {anos}")
    exigir(all(d["origem"]["url"] and d["origem"]["coletado_em"] for d in dados), "ano sem origem")
    for antes, depois in zip(dados, dados[1:]):
        for campo in ("escolas", "matriculas"):
            variacao = abs(depois[campo] / antes[campo] - 1)
            exigir(variacao <= VARIACAO_MAXIMA,
                   f'{campo} variou {variacao:.0%} entre {antes["ano"]} e {depois["ano"]}: confira na fonte')
    for e in escolas["dados"]:
        exigir(set(e) == CAMPOS_ESCOLA, f'campos inesperados na escola {e.get("codigo")}')
        exigir(None not in e["infra"].values(), f'infraestrutura vazia na escola {e["codigo"]}')
    ultimo = {k: v for k, v in dados[-1].items() if k != "origem"}
    exigir(escolas["meta"]["ano_referencia"] == anos[-1], "lista de escolas não é do último ano")
    exigir(resumir(escolas["dados"], anos[-1]) == ultimo, "lista de escolas não bate com a série")


def ler_json(caminho):
    return json.loads(caminho.read_text("utf-8")) if caminho.exists() else None


def coletar(destino=DESTINO, listar=listar_links):
    hoje = date.today().isoformat()
    antiga, lista = ler_json(destino / "escolas-serie.json"), None
    guardados = {d["ano"]: d for d in antiga["dados"]} if antiga else {}
    historico = ler_json(destino / "escolas-historico.json") or {"nomes": {}, "anos": {}}
    if historico.get("itens") != list(ITENS):
        historico["anos"] = {}
    links = listar()
    ultimo, dados = max(links), []
    for ano, url in links.items():
        versao = versao_do_arquivo(url)
        origem = {"url": url, "versao": versao, "coletado_em": hoje}
        atual = guardados.get(ano)
        if atual and atual["origem"]["versao"] == versao and atual["origem"]["url"] == url and str(ano) in historico["anos"]:
            print(f"{ano}: sem mudança")
            dados.append(atual)
            continue
        print(f"{ano}: baixando", flush=True)
        with baixar(url) as arquivo:
            linhas = ler_zip(arquivo)
        escolas = escolas_ativas(linhas, ano)
        historico["anos"][str(ano)] = historico_do_ano(linhas)
        historico["nomes"] |= {e["codigo"]: e["nome"] for e in escolas if ano == ultimo or e["codigo"] not in historico["nomes"]}
        dados.append({**resumir(escolas, ano), "origem": origem})
        if ano == ultimo:
            lista = escolas
    if lista is None:
        lista = ler_json(destino / "escolas.json")["dados"]
    meta = {"fonte": FONTE, "verificado_em": hoje}
    origem = dados[-1]["origem"]
    docs = {
        "escolas.json": {"meta": {**meta, "url": origem["url"], "ano_referencia": ultimo,
                                  "coletado_em": origem["coletado_em"]}, "dados": lista},
        "escolas-serie.json": {"meta": {**meta, "url": PAGINA, "ano_referencia": f"{ANO_INICIAL}-{ultimo}",
                                        "coletado_em": max(d["origem"]["coletado_em"] for d in dados)},
                               "dados": dados},
    }
    validar_saida(*docs.values())
    docs["escolas-historico.json"] = {"meta": docs["escolas-serie.json"]["meta"], "itens": list(ITENS), "nomes": historico["nomes"],
                                      "anos": dict(sorted(historico["anos"].items()))}
    validar_historico(docs["escolas-historico.json"], docs["escolas-serie.json"])
    for nome, doc in docs.items():
        (destino / nome).write_text(json.dumps(doc, ensure_ascii=False, **({"separators": (",", ":")} if "historico" in nome else {"indent": 1})) + "\n", "utf-8")


def main():
    try:
        if "--validar" in sys.argv:
            serie = ler_json(DESTINO / "escolas-serie.json")
            validar_saida(ler_json(DESTINO / "escolas.json"), serie)
            validar_historico(ler_json(DESTINO / "escolas-historico.json"), serie)
        else:
            inicio, deu_certo = time.monotonic(), False
            try:
                coletar()
                deu_certo = True
            finally:
                registrar_coleta("escolas", time.monotonic() - inicio, deu_certo)
    except (ErroDados, OSError, zipfile.BadZipFile, KeyError, TypeError, ValueError) as erro:
        sys.exit(f"ERRO: {type(erro).__name__}: {erro}\nNenhum arquivo foi alterado.")
    print("Dados válidos.")


if __name__ == "__main__":
    main()
