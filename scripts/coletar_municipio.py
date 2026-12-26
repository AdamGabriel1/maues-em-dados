"""Coleta população, nascimentos, saneamento, economia e guaraná (IBGE), IDEB (INEP), mortalidade infantil e
vacinação (DataSUS), orçamento (Tesouro), rios e chuva (ANA) e focos de queimada (INPE).

  python scripts/coletar_municipio.py                    coleta tudo
  python scripts/coletar_municipio.py rio                coleta só uma parte
  python scripts/coletar_municipio.py --validar          só confere os JSON já gerados

Usa apenas a biblioteca padrão. Cada parte é gravada inteira ou não é gravada, e a falha de uma não impede as outras.
"""
import calendar
import csv
import io
import json
import re
import shutil
import statistics
import sys
import tempfile
import time
import urllib.request
import zipfile
import xml.etree.ElementTree as ET
from collections import defaultdict
from contextlib import contextmanager
from datetime import date, timedelta
from urllib.parse import quote, urlencode

from coletar_escolas import DESTINO, ErroDados, abrir, exigir, ler_json

MAUES = "1302900"
MUNICIPIOS = {MAUES: "Maués", "1301902": "Itacoatiara", "1303403": "Parintins"}
IBGE = "https://servicodados.ibge.gov.br/api/v3/agregados"
SICONFI = "https://apidatalake.tesouro.gov.br/ords/siconfi/tt/dca"
ANA = "https://telemetriaws1.ana.gov.br/ServiceANA.asmx"
ANO_ORCAMENTO = 2014  # primeiro ano com dados de Maués na API
ESTACOES = {
    "16250000": {"nome": "Osório Fonseca", "municipio": "Maués", "rio": "Paraconi"},
    "16350002": {"nome": "Parintins", "municipio": "Parintins", "rio": "Amazonas"},
    "16030000": {"nome": "Itacoatiara", "municipio": "Itacoatiara", "rio": "Amazonas"},
}
ANOS_MINIMOS = 15  # por dia do ano, para a faixa histórica fazer sentido
DIAS_RECENTES = 400
INPE = "https://dataserver-coids.inpe.br/queimadas/queimadas/focos/csv"
SATELITE = "AQUA_M-T"  # satélite de referência: o único que permite comparar anos
PLUVIOMETRO = {"codigo": "00357001", "nome": "Maués", "municipio": "Maués"}
ANO_CHUVA = 1999  # de 1990 a 1998 a estação marcou bem menos que as vizinhas (357003 e 357004): medição suspeita
ANO_FOCOS = 2003  # primeiro ano da série anual de referência


def baixar_json(url):
    with abrir(url) as r:
        return json.loads(r.read().decode("utf-8"))


def baixar_xml(url):
    with abrir(url) as r:
        return ET.fromstring(r.read())


def meta(fonte, url, referencia):
    hoje = date.today().isoformat()
    return {"fonte": fonte, "url": url, "ano_referencia": referencia, "coletado_em": hoje, "verificado_em": hoje}


# ---------- população ----------

def serie_ibge(resposta):
    """{código do município: {ano: valor}} de uma variável sem outras classificações."""
    return {s["localidade"]["id"]: {int(a): int(v) for a, v in s["serie"].items() if v.isdigit()}
            for s in resposta[0]["resultados"][0]["series"]}


def faixas_de_idade(resposta):
    """Junta homens e mulheres por faixa de cinco anos."""
    faixas = defaultdict(dict)
    for r in resposta[0]["resultados"]:
        c = {x["nome"]: next(iter(x["categoria"].values())) for x in r["classificacoes"]}
        m = re.fullmatch(r"(\d+) a (\d+) anos", c["Idade"])
        if c["Idade"] != "100 anos ou mais" and not (m and int(m[2]) - int(m[1]) == 4):
            continue
        valor = r["series"][0]["serie"]["2022"]
        faixas[c["Idade"]][c["Sexo"].lower()] = 0 if valor == "-" else int(valor)
    ordem = sorted(faixas, key=lambda f: int(f.split()[0]))
    return [{"faixa": f, **faixas[f]} for f in ordem]


def coletar_populacao():
    locais = "N6[" + ",".join(MUNICIPIOS) + "]"
    antigos = serie_ibge(baixar_json(f"{IBGE}/200/periodos/all/variaveis/93?localidades={locais}"))
    censo = serie_ibge(baixar_json(f"{IBGE}/9514/periodos/2022/variaveis/93?localidades={locais}"))
    estimativas = serie_ibge(baixar_json(f"{IBGE}/6579/periodos/all/variaveis/9324?localidades={locais}"))
    idade = baixar_json(f"{IBGE}/9514/periodos/2022/variaveis/93?localidades=N6[{MAUES}]"
                        "&classificacao=2[4,5]|287[all]|286[113635]")
    ultimo = max(estimativas[MAUES])
    return {
        "meta": meta("IBGE, Censos Demográficos e Estimativas da População",
                     "https://www.ibge.gov.br/cidades-e-estados/am/maues.html", f"{min(antigos[MAUES])}-{ultimo}"),
        "municipios": [{"codigo": c, "nome": n, "censos": {**antigos[c], **censo[c]}, "estimativas": estimativas[c]}
                       for c, n in MUNICIPIOS.items()],
        "idades": faixas_de_idade(idade),
    }


def validar_populacao(doc):
    exigir([m["codigo"] for m in doc["municipios"]] == list(MUNICIPIOS), "população: municípios inesperados")
    for m in doc["municipios"]:
        exigir({"1991", "2000", "2010", "2022"} <= {str(a) for a in m["censos"]}, f'{m["nome"]}: falta algum censo')
        valores = [*m["censos"].values(), *m["estimativas"].values()]
        exigir(m["estimativas"] and all(5_000 < v < 500_000 for v in valores), f'{m["nome"]}: população fora do esperado')
    soma = sum(f["homens"] + f["mulheres"] for f in doc["idades"])
    censo = {str(a): v for a, v in doc["municipios"][0]["censos"].items()}["2022"]
    exigir(soma == censo, f"faixas de idade somam {soma}, censo diz {censo}")


# ---------- orçamento ----------

def ler_despesas(itens, onde):
    """Despesa liquidada por função. A soma precisa bater com o total da mesma declaração."""
    liquidadas = [(i["conta"].strip(), i["valor"]) for i in itens if i["coluna"] == "Despesas Liquidadas"]
    funcoes = {c[5:]: v for c, v in liquidadas if re.match(r"\d\d - ", c)}
    totais = [v for c, v in liquidadas if re.sub(r"[^a-z]", "", c.lower()) == "despesasexcetointraoramentrias"]
    exigir(len(totais) == 1, f"{onde}: esperava um total de despesas, achei {len(totais)}")
    exigir(abs(sum(funcoes.values()) - totais[0]) < 1, f"{onde}: funções somam {sum(funcoes.values()):.2f}, total {totais[0]:.2f}")
    return round(totais[0], 2), funcoes


def ler_receitas(itens, onde):
    """Receita líquida das deduções, e quanto dela veio de transferências correntes e de capital."""
    def liquida(prefixo):
        # O sinal das deduções muda de um ano para outro na fonte.
        linhas = [i for i in itens if i["conta"].startswith(prefixo)]
        bruta = [i["valor"] for i in linhas if i["coluna"] == "Receitas Brutas Realizadas"]
        exigir(len(bruta) <= 1, f"{onde}: conta {prefixo} repetida")
        return sum(bruta) - sum(abs(i["valor"]) for i in linhas if i["coluna"].startswith("Deduções"))
    correntes, capital = liquida("1.0.0.0.00"), liquida("2.0.0.0.00")
    exigir(correntes > 0, f"{onde}: sem receitas correntes")
    transferencias = liquida("1.7.0.0.00") + liquida("2.4.0.0.00")
    exigir(0 <= transferencias <= correntes + capital + 1, f"{onde}: transferências maiores que a receita")
    return round(correntes + capital, 2), round(transferencias, 2)


def coletar_orcamento():
    def itens(ano, codigo, anexo):
        doc = baixar_json(f"{SICONFI}?an_exercicio={ano}&no_anexo={quote(anexo)}&id_ente={codigo}")
        exigir(not doc.get("hasMore"), f"{ano} {codigo}: resposta em várias páginas")
        return doc["items"]
    municipios, falhas = [], []
    for codigo, nome in MUNICIPIOS.items():
        anos = []
        for ano in range(ANO_ORCAMENTO, date.today().year):
            onde = f"{nome} {ano}"
            despesas, receitas = itens(ano, codigo, "DCA-Anexo I-E"), itens(ano, codigo, "DCA-Anexo I-C")
            if not despesas or not receitas:
                falhas.append(f"{onde}: declaração não publicada")
                continue
            try:
                total, funcoes = ler_despesas(despesas, onde)
                receita, transferencias = ler_receitas(receitas, onde)
            except ErroDados as erro:
                falhas.append(str(erro))  # o ano fica de fora e a ausência aparece no site
                continue
            anos.append({"ano": ano, "despesa": total, "funcoes": funcoes, "receita": receita, "transferencias": transferencias})
        municipios.append({"codigo": codigo, "nome": nome, "anos": anos})
    for f in falhas:
        print("aviso:", f)
    ultimo = max(a["ano"] for a in municipios[0]["anos"])
    return {"meta": meta("Tesouro Nacional, Siconfi, Declaração de Contas Anuais (anexos I-C e I-E)",
                         "https://siconfi.tesouro.gov.br/", f"{ANO_ORCAMENTO}-{ultimo}"),
            "municipios": municipios, "ausencias": falhas}


def validar_orcamento(doc):
    exigir([m["codigo"] for m in doc["municipios"]] == list(MUNICIPIOS), "orçamento: municípios inesperados")
    exigir(len(doc["municipios"][0]["anos"]) >= 8, "orçamento de Maués com poucos anos")
    for m in doc["municipios"]:
        for a in m["anos"]:
            onde = f'{m["nome"]} {a["ano"]}'
            exigir(abs(sum(a["funcoes"].values()) - a["despesa"]) < 1, f"{onde}: funções não somam o total")
            exigir(0.6 < a["despesa"] / a["receita"] < 1.4, f"{onde}: despesa e receita incompatíveis")


# ---------- rios ----------

def ler_historico(raiz):
    """Cota média de cada dia, em cm. Prefere o dado consistido e a média diária pronta."""
    meses = defaultdict(list)
    for x in raiz.iter("SerieHistorica"):
        prioridade = (int(x.findtext("NivelConsistencia")), x.findtext("MediaDiaria") == "1")
        meses[x.findtext("DataHora")[:7]].append((prioridade, x))
    dias = {}
    for mes, linhas in meses.items():
        melhor = max(p for p, _ in linhas)
        for d in range(1, 32):
            # Sem média pronta, há uma linha para cada leitura do dia (7h e 17h).
            valores = [float(v) for p, x in linhas if p == melhor and (v := x.findtext(f"Cota{d:02}"))]
            if valores:
                try:
                    dias[date.fromisoformat(f"{mes}-{d:02}")] = sum(valores) / len(valores)
                except ValueError:
                    raise ErroDados(f"cota em dia inexistente: {mes}-{d:02}") from None
    return dias


def ler_telemetria(raiz):
    """Mediana de cada dia: resiste a leituras isoladas com defeito do sensor."""
    dias = defaultdict(list)
    for x in raiz.iter("DadosHidrometereologicos"):
        nivel, hora = x.findtext("Nivel"), x.findtext("DataHora")
        if nivel and hora:
            dias[date.fromisoformat(hora[:10])].append(float(nivel))
    return {d: statistics.median(v) for d, v in dias.items()}


def faixa_historica(dias, ate):
    """Para cada dia do ano, [mínimo, mediana, máximo] nos anos anteriores ao de `ate`."""
    por_dia = defaultdict(list)
    for d, v in dias.items():
        if d.year < ate.year and (d.month, d.day) != (2, 29):
            por_dia[d.month, d.day].append(v)
    if len(por_dia) < 365 or min(map(len, por_dia.values())) < ANOS_MINIMOS:
        return None
    return [[round(min(v)), round(statistics.median(v)), round(max(v))] for _, v in sorted(por_dia.items())]


def montar_estacao(codigo, historico, telemetria):
    juntos = [abs(telemetria[d] - historico[d]) for d in telemetria if d in historico]
    exigir(not juntos or statistics.median(juntos) <= 10, f"estação {codigo}: telemetria e régua não batem")
    dias = {**telemetria, **historico}
    exigir(dias, f"estação {codigo} sem dados")
    ultimo = max(dias)
    exigir(ultimo <= date.today() and all(-600 < v < 3500 for v in dias.values()), f"estação {codigo}: valor fora do esperado")
    faixa = faixa_historica(dias, ultimo)
    exigir(faixa, f"estação {codigo}: poucos anos para a faixa histórica")
    extremo = lambda f: (lambda d: {"data": d.isoformat(), "cm": round(dias[d])})(f(dias, key=dias.get))
    return {
        "codigo": codigo, **ESTACOES[codigo], "inicio": min(dias).year,
        "maior": extremo(max), "menor": extremo(min),
        "faixa": faixa,
        "recente": [[d.isoformat(), round(dias[d])] for d in sorted(dias) if d > ultimo - timedelta(DIAS_RECENTES)],
    }


def coletar_rio():
    hoje = date.today()
    estacoes = []
    for codigo in ESTACOES:
        historico = ler_historico(baixar_xml(
            f"{ANA}/HidroSerieHistorica?codEstacao={codigo}&dataInicio=01/01/1970&dataFim=&tipoDados=1&nivelConsistencia="))
        inicio = hoje - timedelta(210)
        telemetria = ler_telemetria(baixar_xml(
            f"{ANA}/DadosHidrometeorologicos?codEstacao={codigo}&dataInicio={inicio:%d/%m/%Y}&dataFim={hoje:%d/%m/%Y}"))
        # O dia de hoje ainda está incompleto, mas é o que mais interessa.
        estacoes.append(montar_estacao(codigo, historico, telemetria))
    return {"meta": meta("ANA, Rede Hidrometeorológica Nacional", "https://www.snirh.gov.br/hidroweb/", f"1970-{hoje.year}"),
            "estacoes": estacoes}


def validar_rio(doc):
    exigir([e["codigo"] for e in doc["estacoes"]] == list(ESTACOES), "estações inesperadas")
    for e in doc["estacoes"]:
        exigir(len(e["faixa"]) == 365 and all(a <= b <= c for a, b, c in e["faixa"]), f'{e["nome"]}: faixa histórica inválida')
        datas = [d for d, _ in e["recente"]]
        exigir(datas and datas == sorted(set(datas)), f'{e["nome"]}: dias repetidos ou fora de ordem')


# ---------- chuva ----------

def ler_chuva(raiz):
    """{ano: [mm de cada mês]}. O mês com algum dia sem medição fica None: a soma sairia menor que a real."""
    meses = {}
    for x in raiz.iter("SerieHistorica"):
        mes, nivel = x.findtext("DataHora")[:7], int(x.findtext("NivelConsistencia"))
        ano, n = int(mes[:4]), int(mes[5:])
        dias = [x.findtext(f"Chuva{d:02}") for d in range(1, calendar.monthrange(ano, n)[1] + 1)]
        valor = round(sum(map(float, dias)), 1) if all(dias) else None
        # Prefere o dado consistido, a não ser que só o bruto esteja completo.
        meses[mes] = max(meses.get(mes, (False, 0, None)), (valor is not None, nivel, valor), key=lambda t: t[:2])
    anos = {}
    for mes, (_, _, valor) in sorted(meses.items()):
        anos.setdefault(mes[:4], [None] * 12)[int(mes[5:]) - 1] = valor
    return anos


def coletar_chuva():
    raiz = baixar_xml(f'{ANA}/HidroSerieHistorica?codEstacao={PLUVIOMETRO["codigo"]}'
                      f"&dataInicio=01/01/{ANO_CHUVA}&dataFim=&tipoDados=2&nivelConsistencia=")
    anos = ler_chuva(raiz)
    exigir(anos, "estação de chuva sem dados")
    return {"meta": meta("ANA, Rede Hidrometeorológica Nacional", "https://www.snirh.gov.br/hidroweb/", f"{ANO_CHUVA}-{max(anos)}"),
            "estacao": PLUVIOMETRO, "anos": anos}


def validar_chuva(doc):
    anos = doc["anos"]
    exigir(list(anos) == [str(a) for a in range(ANO_CHUVA, int(max(anos)) + 1)], "chuva: anos faltando")
    valores = [v for meses in anos.values() for v in meses if v is not None]
    exigir(all(len(m) == 12 for m in anos.values()) and all(0 <= v < 1200 for v in valores), "chuva: valor fora do esperado")
    completos = [sum(m) for m in anos.values() if None not in m]
    exigir(len(completos) >= 20, "chuva: poucos anos completos")
    exigir(all(1000 < t < 5000 for t in completos), "chuva: total anual fora do esperado")


# ---------- guaraná ----------

def coletar_guarana():
    resposta = baixar_json(f"{IBGE}/1613/periodos/all/variaveis/214|216?localidades=N6[{MAUES}]|N3[13]&classificacao=82[2732]")
    exigir([(v["id"], v["unidade"]) for v in resposta] == [("214", "Toneladas"), ("216", "Hectares")], "guaraná: unidades mudaram")
    # "..." é dado não disponível: o ano fica de fora.
    toneladas, hectares = ({s["localidade"]["id"]: {a: int(v) for a, v in s["serie"].items() if v.isdigit()}
                            for s in r["resultados"][0]["series"]} for r in resposta)
    anos = [{"ano": int(a), "toneladas": t, "hectares": hectares[MAUES][a], "amazonas": toneladas["13"][a]}
            for a, t in sorted(toneladas[MAUES].items())]
    return {"meta": meta("IBGE, Produção Agrícola Municipal, tabela 1613", "https://sidra.ibge.gov.br/tabela/1613",
                         f'{anos[0]["ano"]}-{anos[-1]["ano"]}'), "anos": anos}


def validar_guarana(doc):
    anos = doc["anos"]
    exigir(len(anos) >= 40 and [a["ano"] for a in anos] == list(range(anos[0]["ano"], anos[-1]["ano"] + 1)), "guaraná: anos faltando")
    for a in anos:
        exigir(0 < a["toneladas"] <= a["amazonas"] < 5000 and 0 < a["hectares"] < 20000, f'guaraná {a["ano"]}: valor fora do esperado')


# ---------- queimadas ----------

def contar_focos(linhas, meses, satelite=None):
    """Soma em meses[código][ano] (12 posições) os focos dos três municípios; devolve a data do mais recente.

    O arquivo anual já vem só com o satélite de referência; o mensal traz todos e precisa do filtro.
    """
    codigos = {nome.upper(): codigo for codigo, nome in MUNICIPIOS.items()}
    ultimo = ""
    for x in csv.DictReader(linhas):
        if satelite and x["satelite"] != satelite:
            continue
        data = (x["data_pas"] if "data_pas" in x else x["data_hora_gmt"])[:10]
        ultimo = max(ultimo, data)
        codigo = codigos.get(x["municipio"])
        if codigo and x["estado"] == "AMAZONAS":
            meses[codigo].setdefault(data[:4], [0] * 12)[int(data[5:7]) - 1] += 1
    return ultimo


def listar_inpe(pasta, padrao):
    with abrir(f"{INPE}/{pasta}/") as r:
        return sorted(set(re.findall(padrao, r.read().decode("utf-8", "replace"))))


@contextmanager
def baixado(url):
    """Baixa o arquivo inteiro antes de ler: os mensais passam de 100 MB e a conexão às vezes cai no meio."""
    with tempfile.TemporaryFile() as tmp:
        for tentativa in range(3):
            try:
                with abrir(url) as r:
                    shutil.copyfileobj(r, tmp)
                    tamanho = r.headers.get("Content-Length")
                exigir(tamanho is None or tmp.tell() == int(tamanho), f"download incompleto de {url}")
                break
            except (OSError, ErroDados):
                if tentativa == 2:
                    raise
                tmp.seek(0)
                tmp.truncate()
        tmp.seek(0)
        yield tmp


def coletar_queimadas():
    anterior = ler_json(DESTINO / "queimadas.json")
    meses = {codigo: {} for codigo in MUNICIPIOS}
    anuais = listar_inpe("anual/Brasil_sat_ref", r"focos_br_ref_(\d{4})\.zip")
    anuais = [int(a) for a in anuais if int(a) >= ANO_FOCOS]
    exigir(anuais and anuais[0] == ANO_FOCOS and len(anuais) == anuais[-1] - ANO_FOCOS + 1, "faltam anos na série anual do INPE")
    for ano in anuais:
        # Ano fechado e já coletado do arquivo anual não muda: não baixa de novo.
        if anterior and ano <= anterior["anual_ate"]:
            for m in anterior["municipios"]:
                meses[m["codigo"]][str(ano)] = m["anos"][str(ano)]
            continue
        with baixado(f"{INPE}/anual/Brasil_sat_ref/focos_br_ref_{ano}.zip") as tmp:
            with zipfile.ZipFile(tmp) as z, z.open(z.namelist()[0]) as f:
                contar_focos(io.TextIOWrapper(f, "utf-8"), meses)
        print(f"  focos de {ano}", file=sys.stderr)
    ultimo = f"{anuais[-1]}-12-31"
    for mes in listar_inpe("mensal/Brasil", r"focos_mensal_br_(\d{6})\.csv"):
        if int(mes[:4]) <= anuais[-1]:
            continue
        with baixado(f"{INPE}/mensal/Brasil/focos_mensal_br_{mes}.csv") as r:
            ultimo = max(ultimo, contar_focos(io.TextIOWrapper(r, "utf-8"), meses, SATELITE))
        print(f"  focos de {mes}", file=sys.stderr)
    anos = [str(a) for a in range(ANO_FOCOS, int(ultimo[:4]) + 1)]
    return {
        "meta": meta("INPE, Programa Queimadas, satélite de referência AQUA_M-T",
                     "https://terrabrasilis.dpi.inpe.br/queimadas/portal/", f"{ANO_FOCOS}-{ultimo[:4]}"),
        "ate": ultimo,
        "anual_ate": anuais[-1],
        "municipios": [{"codigo": codigo, "nome": nome, "anos": {a: meses[codigo].get(a, [0] * 12) for a in anos}}
                       for codigo, nome in MUNICIPIOS.items()],
    }


def validar_queimadas(doc):
    exigir([m["codigo"] for m in doc["municipios"]] == list(MUNICIPIOS), "municípios inesperados")
    anos = [str(a) for a in range(ANO_FOCOS, int(doc["ate"][:4]) + 1)]
    for m in doc["municipios"]:
        exigir(list(m["anos"]) == anos, f'{m["nome"]}: anos faltando')
        exigir(all(len(v) == 12 and min(v) >= 0 for v in m["anos"].values()), f'{m["nome"]}: meses inválidos')
        # Na Amazônia não há ano sem nenhum foco: zero indica nome de município que mudou.
        exigir(all(sum(v) for a, v in m["anos"].items() if int(a) <= doc["anual_ate"]), f'{m["nome"]}: ano sem focos')


# ---------- saneamento ----------

def categorias(resposta):
    """{município: {nome da categoria: valor}} de uma variável com uma classificação. "-" é zero."""
    por_local = defaultdict(dict)
    for r in resposta[0]["resultados"]:
        nome = next(iter(r["classificacoes"][0]["categoria"].values()))
        for s in r["series"]:
            valor = next(iter(s["serie"].values()))
            por_local[s["localidade"]["id"]][nome] = 0 if valor == "-" else int(valor)
    return por_local


def agrupar_agua(c):
    """Principal forma de abastecimento, esteja ou não o domicílio ligado à rede."""
    grupos = {"rede": c["Possui ligação à rede geral e a utiliza como forma principal"], "poco": 0, "rio": 0, "outra": 0}
    for nome, valor in c.items():
        # Só as folhas têm " - ": as outras linhas são subtotais.
        if " - " not in nome:
            continue
        forma = nome.rsplit(" - ", 1)[1]
        grupo = "poco" if forma.startswith(("Poço", "Fonte")) else "rio" if forma.startswith("Rios") else "outra"
        grupos[grupo] += valor
    return grupos


ESGOTO = {
    "rede": ["Rede geral ou pluvial", "Fossa séptica ou fossa filtro ligada à rede"],
    "fossa_septica": ["Fossa séptica ou fossa filtro não ligada à rede"],
    "fossa_rudimentar": ["Fossa rudimentar ou buraco"],
    "a_ceu_aberto": ["Vala", "Rio, lago, córrego ou mar", "Outra forma"],
    "sem_banheiro": ["Não tinham banheiro nem sanitário"],
}
LIXO = {
    "coletado": ["Coletado no domicílio por serviço de limpeza", "Depositado em caçamba de serviço de limpeza"],
    "queimado": ["Queimado na propriedade"],
    "enterrado": ["Enterrado na propriedade"],
    "jogado": ["Jogado em terreno baldio, encosta ou área pública"],
    "outro": ["Outro destino"],
}


def agrupar(c, grupos):
    return {grupo: sum(c[n] for n in nomes) for grupo, nomes in grupos.items()}


def coletar_saneamento():
    locais = "N6[" + ",".join(MUNICIPIOS) + "]"

    def ler(tabela, classificacao):
        return categorias(baixar_json(
            f"{IBGE}/{tabela}/periodos/2022/variaveis/381?localidades={locais}&classificacao={classificacao}[all]"))
    agua, esgoto, lixo = ler(6803, 1821), ler(6805, 11558), ler(6892, 67)
    return {
        "meta": meta("IBGE, Censo Demográfico, tabelas 6803, 6805 e 6892", "https://sidra.ibge.gov.br/tabela/6803", 2022),
        "municipios": [{"codigo": c, "nome": n, "domicilios": agua[c]["Total"], "agua": agrupar_agua(agua[c]),
                        "esgoto": agrupar(esgoto[c], ESGOTO), "lixo": agrupar(lixo[c], LIXO)}
                       for c, n in MUNICIPIOS.items()],
    }


def validar_saneamento(doc):
    exigir([m["codigo"] for m in doc["municipios"]] == list(MUNICIPIOS), "saneamento: municípios inesperados")
    for m in doc["municipios"]:
        for tema in ("agua", "esgoto", "lixo"):
            total = sum(m[tema].values())
            exigir(m["domicilios"] > 1000 and total == m["domicilios"],
                   f'{m["nome"]}: {tema} soma {total}, há {m["domicilios"]} domicílios')


# ---------- economia ----------

SETORES = {"37": "total", "513": "agropecuaria", "517": "industria", "6575": "servicos", "525": "publico", "543": "impostos"}
FRUTOS = ("Abacaxi", "Coco-da-baía")  # o IBGE conta estes em mil frutos, não em toneladas


def pib_por_ano(resposta):
    """Valores em reais. A divisão por setor sai anos depois do total: enquanto não sai, fica None."""
    anos = defaultdict(dict)
    for v in resposta:
        for ano, valor in v["resultados"][0]["series"][0]["serie"].items():
            anos[int(ano)][SETORES[v["id"]]] = int(valor) * 1000 if valor.lstrip("-").isdigit() else None
    return [{"ano": a, **anos[a]} for a in sorted(anos) if anos[a]["total"] is not None]


def producao(resposta, variaveis):
    """{nome do produto: {campo: valor}}, só com o que Maués de fato produz."""
    itens = defaultdict(dict)
    for v in resposta:
        for r in v["resultados"]:
            codigo, nome = next(iter(r["classificacoes"][0]["categoria"].items()))
            valor = next(iter(r["series"][0]["serie"].values()))
            if codigo != "0" and valor.isdigit() and int(valor):
                itens[nome][variaveis[v["id"]]] = int(valor)
    return itens


def coletar_economia():
    onde = f"localidades=N6[{MAUES}]"
    pib = pib_por_ano(baixar_json(f'{IBGE}/5938/periodos/all/variaveis/{"|".join(SETORES)}?{onde}'))
    lavouras = baixar_json(f"{IBGE}/5457/periodos/-1/variaveis/214|215?{onde}&classificacao=782[all]")
    rebanho = baixar_json(f"{IBGE}/3939/periodos/-1/variaveis/105?{onde}&classificacao=79[all]")
    ano_lavoura = int(max(lavouras[0]["resultados"][0]["series"][0]["serie"]))
    ano_rebanho = int(max(rebanho[0]["resultados"][0]["series"][0]["serie"]))
    plantado = producao(lavouras, {"214": "quantidade", "215": "valor"})
    culturas = [{"nome": n.rstrip("*"), "unidade": "mil frutos" if n.rstrip("*") in FRUTOS else "t",
                 "quantidade": i["quantidade"], "valor": i["valor"] * 1000}
                for n, i in plantado.items() if "quantidade" in i and "valor" in i]
    # "Suíno - matrizes" e "Galináceos - galinhas" já estão dentro do total da espécie.
    criacoes = [{"nome": n.removesuffix(" - total"), "cabecas": i["cabecas"]}
                for n, i in producao(rebanho, {"105": "cabecas"}).items() if " - " not in n or n.endswith(" - total")]
    return {
        "meta": meta("IBGE, PIB dos Municípios, Produção Agrícola Municipal e Pesquisa da Pecuária Municipal",
                     "https://sidra.ibge.gov.br/tabela/5938", f'{pib[0]["ano"]}-{pib[-1]["ano"]}'),
        "pib": pib,
        "lavouras": {"ano": ano_lavoura, "itens": sorted(culturas, key=lambda c: -c["valor"])},
        "rebanho": {"ano": ano_rebanho, "itens": sorted(criacoes, key=lambda c: -c["cabecas"])},
    }


def validar_economia(doc):
    pib = doc["pib"]
    exigir(len(pib) >= 15 and [p["ano"] for p in pib] == list(range(pib[0]["ano"], pib[-1]["ano"] + 1)), "economia: PIB com anos faltando")
    for p in pib:
        exigir(10_000_000 < p["total"] < 100_000_000_000, f'PIB {p["ano"]}: valor fora do esperado')
        partes = [p[s] for s in SETORES.values() if s != "total"]
        if None not in partes:
            # A fonte arredonda cada parcela em mil reais.
            exigir(abs(sum(partes) - p["total"]) <= 5000, f'PIB {p["ano"]}: setores não somam o total')
    exigir(any(None not in p.values() for p in pib), "economia: nenhum ano com PIB por setor")
    exigir(doc["lavouras"]["itens"] and doc["rebanho"]["itens"], "economia: sem lavouras ou rebanho")


# ---------- nascimentos ----------

COMPARADOS = {MAUES: "Maués", "13": "Amazonas", "1": "Brasil"}
IDADES_ADOLESCENTES = ("5370", "5414")  # menos de 15 e de 15 a 19 anos
IDADE_IGNORADA = "5413"
# Antes disso a idade da mãe em Maués oscila sem explicação (5% em 2020, 25% em 2021), ao contrário do estado e do país.
ANO_NASCIMENTOS = 2021


def ler_nascimentos(resposta):
    """{local: {ano do registro: {grupo de idade da mãe: nascidos vivos}}}."""
    dados = defaultdict(lambda: defaultdict(dict))
    for r in resposta[0]["resultados"]:
        idade = next(k for c in r["classificacoes"] if c["nome"].startswith("Idade") for k in c["categoria"])
        for s in r["series"]:
            for ano, valor in s["serie"].items():
                if valor.isdigit() or valor == "-":
                    dados[s["localidade"]["id"]][int(ano)][idade] = 0 if valor == "-" else int(valor)
    return dados


def coletar_nascimentos():
    idades = ",".join(["0", *IDADES_ADOLESCENTES, IDADE_IGNORADA])
    dados = ler_nascimentos(baixar_json(
        f"{IBGE}/2609/periodos/all/variaveis/217?localidades=N6[{MAUES}]|N3[13]|N1[all]"
        f"&classificacao=232[0]|240[{idades}]|2[0]"))
    municipios = [{"codigo": c, "nome": n, "anos": [
        {"ano": ano, "total": v["0"], "mae_ate_19": sum(v[i] for i in IDADES_ADOLESCENTES), "idade_ignorada": v[IDADE_IGNORADA]}
        for ano, v in sorted(dados[c].items()) if ano >= ANO_NASCIMENTOS]} for c, n in COMPARADOS.items()]
    anos = [a["ano"] for a in municipios[0]["anos"]]
    return {"meta": meta("IBGE, Estatísticas do Registro Civil, tabela 2609", "https://sidra.ibge.gov.br/tabela/2609",
                         f"{anos[0]}-{anos[-1]}"), "municipios": municipios}


def validar_nascimentos(doc):
    exigir([m["codigo"] for m in doc["municipios"]] == list(COMPARADOS), "nascimentos: locais inesperados")
    for m in doc["municipios"]:
        anos = [a["ano"] for a in m["anos"]]
        exigir(len(anos) >= 5 and anos == list(range(ANO_NASCIMENTOS, anos[-1] + 1)), f'{m["nome"]}: nascimentos com anos faltando')
        for a in m["anos"]:
            exigir(0 <= a["mae_ate_19"] <= a["total"] - a["idade_ignorada"] and a["total"] > 100,
                   f'{m["nome"]} {a["ano"]}: nascimentos fora do esperado')


# ---------- IDEB ----------

INEP_IDEB = "https://download.inep.gov.br/ideb/resultados"
ETAPAS_IDEB = ("anos_iniciais", "anos_finais", "ensino_medio")
XLSX = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"


def linhas_xlsx(arquivo):
    """Cada linha da primeira planilha como {coluna: texto}. A biblioteca padrão basta para isso."""
    with zipfile.ZipFile(arquivo) as z:
        with z.open("xl/sharedStrings.xml") as f:
            textos = ["".join(t.text or "" for t in si.iter(f"{XLSX}t")) for si in ET.parse(f).getroot()]
        with z.open("xl/worksheets/sheet1.xml") as f:
            for _, linha in ET.iterparse(f):
                if linha.tag != f"{XLSX}row":
                    continue
                valores = {}
                for c in linha:
                    v = c.find(f"{XLSX}v")
                    if v is not None:
                        valores[re.sub(r"\d", "", c.get("r"))] = textos[int(v.text)] if c.get("t") == "s" else v.text
                yield valores
                linha.clear()


def ler_ideb(linhas):
    """{código do município: {rede: {ano: nota}}}. Sem nota ("-" ou "ND"), o ano fica de fora."""
    colunas, notas = None, defaultdict(dict)
    for linha in linhas:
        if colunas is None:
            # A linha com os nomes técnicos vem depois de vários títulos.
            if "CO_MUNICIPIO" in linha.values():
                colunas = {nome: letra for letra, nome in linha.items()}
            continue
        codigo = linha.get(colunas["CO_MUNICIPIO"])
        if codigo not in MUNICIPIOS:
            continue
        anos = {}
        for nome, letra in colunas.items():
            m = re.fullmatch(r"VL_OBSERVADO_(\d{4})", nome)
            valor = linha.get(letra, "").replace(",", ".")
            if m and re.fullmatch(r"\d+(\.\d+)?", valor):
                anos[m[1]] = round(float(valor), 1)
        if anos:
            notas[codigo][linha[colunas["REDE"]]] = anos
    exigir(colunas, "IDEB: a planilha mudou de formato")
    return notas


def existe(url):
    """O servidor do INEP derruba conexões de vez em quando: tenta três vezes antes de desistir."""
    pedido = urllib.request.Request(url, method="HEAD", headers={"User-Agent": "maues-em-dados"})
    for tentativa in range(3):
        try:
            with urllib.request.urlopen(pedido, timeout=60):
                return True
        except OSError as erro:
            if getattr(erro, "code", None) == 404:
                return False
            if tentativa == 2:
                raise
            time.sleep(5 * (tentativa + 1))


def edicao_do_ideb():
    """O IDEB sai a cada dois anos, em anos ímpares: procura a edição mais nova já publicada."""
    ano = date.today().year
    for edicao in range(ano if ano % 2 else ano - 1, 2022, -2):
        if existe(f"{INEP_IDEB}/divulgacao_{ETAPAS_IDEB[0]}_municipios_{edicao}.zip"):
            return edicao
    raise ErroDados("IDEB: nenhuma edição encontrada no INEP")


def coletar_ideb():
    edicao = edicao_do_ideb()
    etapas = {}
    for etapa in ETAPAS_IDEB:
        with baixado(f"{INEP_IDEB}/divulgacao_{etapa}_municipios_{edicao}.zip") as tmp, zipfile.ZipFile(tmp) as z:
            planilhas = [n for n in z.namelist() if n.endswith(".xlsx")]
            exigir(len(planilhas) == 1, f"IDEB {etapa}: esperava uma planilha")
            notas = ler_ideb(linhas_xlsx(io.BytesIO(z.read(planilhas[0]))))
        etapas[etapa] = [{"codigo": c, "nome": n, "redes": notas.get(c, {})} for c, n in MUNICIPIOS.items()]
        print(f"  IDEB {etapa}", file=sys.stderr)
    return {"meta": meta("INEP, IDEB por município",
                         "https://www.gov.br/inep/pt-br/areas-de-atuacao/pesquisas-estatisticas-e-indicadores/ideb", edicao),
            "etapas": etapas}


def validar_ideb(doc):
    exigir(list(doc["etapas"]) == list(ETAPAS_IDEB), "IDEB: etapas inesperadas")
    for etapa, municipios in doc["etapas"].items():
        exigir([m["codigo"] for m in municipios] == list(MUNICIPIOS), f"IDEB {etapa}: municípios inesperados")
        exigir(str(doc["meta"]["ano_referencia"]) in municipios[0]["redes"].get("Pública", {}),
               f"IDEB {etapa}: Maués sem nota da rede pública na última edição")
        exigir(all(0 <= v <= 10 for m in municipios for anos in m["redes"].values() for v in anos.values()),
               f"IDEB {etapa}: nota fora de 0 a 10")


# ---------- mortalidade infantil ----------

MORTALIDADE = "https://servicodados.ibge.gov.br/api/v1/pesquisas/indicadores/30279/resultados"
# A API do IBGE usa o código do município sem o dígito verificador.
LOCAIS_MORTALIDADE = {"130290": "Maués", "130190": "Itacoatiara", "130340": "Parintins", "13": "Amazonas"}


def ler_mortalidade(resposta):
    """{local: {ano: óbitos de menores de um ano por mil nascidos vivos}}."""
    return {r["localidade"]: {a: float(v) for a, v in sorted(r["res"].items()) if v and re.fullmatch(r"\d+(\.\d+)?", v)}
            for r in resposta[0]["res"]}


def coletar_mortalidade():
    taxas = ler_mortalidade(baixar_json(f'{MORTALIDADE}/{"|".join(LOCAIS_MORTALIDADE)}'))
    anos = list(taxas["130290"])
    return {"meta": meta("Ministério da Saúde (DataSUS), pelo IBGE Cidades",
                         "https://cidades.ibge.gov.br/brasil/am/maues/panorama", f"{anos[0]}-{anos[-1]}"),
            "locais": [{"nome": n, "anos": taxas[c]} for c, n in LOCAIS_MORTALIDADE.items()]}


def validar_mortalidade(doc):
    exigir([x["nome"] for x in doc["locais"]] == list(LOCAIS_MORTALIDADE.values()), "mortalidade: locais inesperados")
    for x in doc["locais"]:
        exigir(len(x["anos"]) >= 15 and all(0 <= v < 100 for v in x["anos"].values()), f'{x["nome"]}: mortalidade fora do esperado')


# ---------- vacinação ----------

TABNET = "http://tabnet.datasus.gov.br/cgi/webtabx.exe?bd_pni/cpnibr.def"
# Nome no site: (rótulo no TabNet, código do imunizante, meta de cobertura em %).
VACINAS = {
    "BCG": ("BCG", "072", 90),
    "Poliomielite": ("Poliomielite", "074", 95),
    "Penta": ("Penta", "080", 95),
    "Tríplice viral (1ª dose)": ("Tríplice Viral  D1", "021", 95),
}
ANOS_VACINACAO = range(2013, 2023)  # o DataSUS encerrou esta série em 2022
LOCAIS_VACINACAO = {"Maués": ("SMunicípio", "130290 MAUES|130290|6"), "Amazonas": ("SUnidade da Federação", "Amazonas|13|2"), "Brasil": None}


def ler_vacinacao(html):
    """{ano: cobertura em %} da tabela que o TabNet escreve dentro de um script."""
    return {ano: round(float(v), 1) for ano, v in re.findall(r'\["(\d{4})"\s*,\{v:\s*([\d.]+)', html)}


def pedir_tabnet(incremento, filtro):
    campos = [("Linha", "Ano|CO_ANO|1|BD_pni\\CNV\\ANO.CNV"), ("Coluna", "--Não-Ativa--"), ("Incremento", incremento),
              *[("PAno", f"{a}|{a}|4") for a in ANOS_VACINACAO], *([filtro] if filtro else []),
              ("nomedef", "bd_pni/cpnibr.def"), ("formato", "table"), ("mostre", "Mostra")]
    pedido = urllib.request.Request(TABNET, data=urlencode(campos, encoding="latin-1").replace("+", "%20").encode(),
                                    headers={"User-Agent": "maues-em-dados"})
    with urllib.request.urlopen(pedido, timeout=180) as r:
        return r.read().decode("latin-1")


def coletar_vacinacao():
    def incremento(rotulo, codigo):
        # O TabNet recebe a própria fórmula do indicador como valor do campo.
        return (f"{rotulo}|= case when sum(case when FATO.CO_IMUNO = '{codigo}' then NU_POPULACAO end)  > 0 then "
                f"sum(case when FATO.CO_IMUNO = '{codigo}' then QT_DOSE end)* 100/"
                f"sum(case when FATO.CO_IMUNO = '{codigo}' then NU_POPULACAO end) else 0 end|2")
    locais = [{"nome": nome, "vacinas": {v: ler_vacinacao(pedir_tabnet(incremento(r, c), filtro))
                                         for v, (r, c, _) in VACINAS.items()}}
              for nome, filtro in LOCAIS_VACINACAO.items()]
    return {"meta": meta("Ministério da Saúde (DataSUS), Programa Nacional de Imunizações",
                         "http://tabnet.datasus.gov.br/cgi/dhdat.exe?bd_pni/cpnibr.def",
                         f"{ANOS_VACINACAO[0]}-{ANOS_VACINACAO[-1]}"),
            "metas": {v: meta_ for v, (_, _, meta_) in VACINAS.items()}, "locais": locais}


def validar_vacinacao(doc):
    exigir([x["nome"] for x in doc["locais"]] == list(LOCAIS_VACINACAO), "vacinação: locais inesperados")
    anos = [str(a) for a in ANOS_VACINACAO]
    for x in doc["locais"]:
        exigir(list(x["vacinas"]) == list(VACINAS), f'{x["nome"]}: vacinas faltando')
        for vacina, valores in x["vacinas"].items():
            # Passar de 100% é possível: a população-alvo é estimada.
            exigir(list(valores) == anos and all(10 < v < 250 for v in valores.values()),
                   f'{x["nome"]} {vacina}: cobertura fora do esperado')
    # O TabNet ignora em silêncio um filtro que não reconhece e devolve o país inteiro.
    series = [x["vacinas"] for x in doc["locais"]]
    exigir(all(a != b for i, a in enumerate(series) for b in series[i + 1:]), "vacinação: dois locais com os mesmos números; o filtro falhou")


PARTES = {
    "ideb": (coletar_ideb, validar_ideb),
    "mortalidade": (coletar_mortalidade, validar_mortalidade),
    "vacinacao": (coletar_vacinacao, validar_vacinacao),
    "nascimentos": (coletar_nascimentos, validar_nascimentos),
    "saneamento": (coletar_saneamento, validar_saneamento),
    "economia": (coletar_economia, validar_economia),
    "populacao": (coletar_populacao, validar_populacao),
    "orcamento": (coletar_orcamento, validar_orcamento),
    "rio": (coletar_rio, validar_rio),
    "chuva": (coletar_chuva, validar_chuva),
    "guarana": (coletar_guarana, validar_guarana),
    "queimadas": (coletar_queimadas, validar_queimadas),
}


def main(argumentos):
    pedidas = [a for a in argumentos if a != "--validar"] or list(PARTES)
    exigir(set(pedidas) <= set(PARTES), f"partes válidas: {', '.join(PARTES)}")
    falhas = []
    for nome in pedidas:
        coletar, validar = PARTES[nome]
        arquivo = DESTINO / f"{nome}.json"
        try:
            if "--validar" in argumentos:
                doc = ler_json(arquivo)
                exigir(doc, f"falta {arquivo.name}")
                validar(doc)
            else:
                doc = coletar()
                validar(doc)
                arquivo.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
        except Exception as erro:  # uma fonte fora do ar ou que mudou de formato não derruba as outras
            falhas.append(nome)
            print(f"ERRO em {nome}: {type(erro).__name__}: {erro}", file=sys.stderr)
            continue
        print(f"{nome}: dados válidos")
    exigir(not falhas, f"falharam e não foram alteradas: {', '.join(falhas)}")


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except ErroDados as erro:
        sys.exit(f"ERRO: {erro}")
