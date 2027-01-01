"""Coleta população, nascimentos, saneamento, economia e guaraná (IBGE), IDEB (INEP), mortalidade infantil e
vacinação (DataSUS), orçamento (Tesouro), rios e chuva (ANA) e focos de queimada (INPE).

  python scripts/coletar_municipio.py                    coleta tudo
  python scripts/coletar_municipio.py rio                coleta só uma parte
  python scripts/coletar_municipio.py --validar          só confere os JSON já gerados

Usa apenas a biblioteca padrão. Cada parte é gravada inteira ou não é gravada, e a falha de uma não impede as outras.
"""
import calendar
import contextlib
import csv
import ftplib
import io
import json
import math
import re
import shutil
import sqlite3
import statistics
import struct
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from collections import defaultdict
from contextlib import contextmanager
from datetime import date, timedelta
from urllib.parse import quote, urlencode

from coletar_escolas import (DESTINO, ErroDados, abrir, escolas_ativas, exigir, ler_json, ler_zip, listar_links,
                             registrar_coleta, resumir)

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


ORIGENS = {
    "Impostos, taxas e contribuições próprios": ("1.1.0.0.00", "1.2.0.0.00"),
    "Patrimônio e serviços": ("1.3.0.0.00", "1.4.0.0.00", "1.5.0.0.00", "1.6.0.0.00"),
    "Transferências da União": ("1.7.1.0.00", "2.4.1.0.00"),
    "Transferências do Estado": ("1.7.2.0.00", "2.4.2.0.00"),
    "Fundeb e outras transferências": ("1.7.3", "1.7.4", "1.7.5", "1.7.6", "1.7.9", "2.4.3", "2.4.4", "2.4.5", "2.4.6", "2.4.9"),
}


def ler_origens(itens, receita):
    """Receita líquida por origem. A classificação mudou em 2022: se as partes não fecham, o ano fica sem divisão."""
    def liquida(prefixo):
        # Só a conta do próprio nível: as filhas repetiriam o valor.
        nivel = prefixo if prefixo.count(".") == 4 else prefixo + ".0.00"
        linhas = [i for i in itens if i["conta"].startswith(nivel + ".0.0 ")]
        bruta = sum(i["valor"] for i in linhas if i["coluna"] == "Receitas Brutas Realizadas")
        return bruta - sum(abs(i["valor"]) for i in linhas if i["coluna"].startswith("Deduções"))
    origens = {nome: round(sum(map(liquida, p)), 2) for nome, p in ORIGENS.items()}
    outras = round(receita - sum(origens.values()), 2)
    if outras < -1 or outras > 0.1 * receita:
        return None
    return {**origens, "Outras receitas": max(outras, 0)}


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
            anos.append({"ano": ano, "despesa": total, "funcoes": funcoes, "receita": receita, "transferencias": transferencias,
                         "origens": ler_origens(receitas, receita)})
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
    def ultimo_ano(tabela, variaveis, classificacao, campos, unidades):
        resposta = baixar_json(f"{IBGE}/{tabela}/periodos/-1/variaveis/{variaveis}?{onde}&classificacao={classificacao}[all]")
        ano = int(max(resposta[0]["resultados"][0]["series"][0]["serie"]))
        nomes = producao(resposta, campos)
        # A unidade muda de um produto para outro e vem junto da variável de quantidade.
        medidas = {next(iter(r["classificacoes"][0]["categoria"].values())): r["series"][0]["serie"] for r in resposta[0]["resultados"]}
        itens = [{"nome": re.sub(r"^[\d.]+ - ", "", n), "unidade": unidades(n), "quantidade": i["quantidade"], "valor": i.get("valor", 0) * 1000}
                 for n, i in nomes.items() if "quantidade" in i and n in medidas
                 # "1 - Alimentícios" é a soma do grupo: só entram os produtos ("1.1 - Açaí").
                 and not re.match(r"\d+ - ", n)]
        return {"ano": ano, "itens": sorted(itens, key=lambda c: -c["valor"])}
    extrativismo = ultimo_ano(289, "144|145", 193, {"144": "quantidade", "145": "valor"},
                              lambda n: "m³" if "Madeira" in n or "Lenha" in n else "t")
    aquicultura = ultimo_ano(3940, "4146|215", 654, {"4146": "quantidade", "215": "valor"},
                             lambda n: "mil unidades" if "Alevino" in n or "larvas" in n else "kg")
    vizinhos = baixar_json(f'{IBGE}/5938/periodos/-1/variaveis/37?localidades=N6[{",".join(MUNICIPIOS)}]')
    pib_vizinhos = {s["localidade"]["id"]: {a: int(v) * 1000 for a, v in s["serie"].items()}
                    for s in vizinhos[0]["resultados"][0]["series"]}
    return {
        "meta": meta("IBGE, PIB dos Municípios, Produção Agrícola Municipal e Pesquisa da Pecuária Municipal",
                     "https://sidra.ibge.gov.br/tabela/5938", f'{pib[0]["ano"]}-{pib[-1]["ano"]}'),
        "pib": pib,
        "lavouras": {"ano": ano_lavoura, "itens": sorted(culturas, key=lambda c: -c["valor"])},
        "rebanho": {"ano": ano_rebanho, "itens": sorted(criacoes, key=lambda c: -c["cabecas"])},
        "extrativismo": extrativismo,
        "aquicultura": aquicultura,
        "pib_vizinhos": pib_vizinhos,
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
    exigir(doc["extrativismo"]["itens"], "economia: sem extrativismo")
    exigir(list(doc["pib_vizinhos"]) and set(doc["pib_vizinhos"]) == set(MUNICIPIOS), "economia: falta o PIB de um vizinho")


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


# ---------- rede de saúde (CNES) ----------

SAUDE = "https://apidadosabertos.saude.gov.br/cnes"
LEITOS = "https://s3.sa-east-1.amazonaws.com/ckan.saude.gov.br/Leitos_SUS/Leitos_csv_{}.zip"


def ler_unidades(estabelecimentos, tipos):
    """Unidades ativas. Telefone e e-mail ficam fora: muitos são de pessoas. Endereço só das unidades públicas."""
    unidades = []
    for e in estabelecimentos:
        if e.get("codigo_motivo_desabilitacao_estabelecimento"):
            continue
        # Natureza jurídica 1xxx é a administração pública. A "esfera" do CNES é a de gestão: vale MUNICIPAL até para farmácia.
        publica = str(e.get("descricao_natureza_juridica_estabelecimento") or "").startswith("1")
        unidades.append({
            "cnes": e["codigo_cnes"], "tipo": nome_do_tipo(tipos[e["codigo_tipo_unidade"]]), "publica": publica,
            # O nome de um consultório particular costuma ser o nome de uma pessoa.
            "nome": " ".join(e["nome_fantasia"].split()) if publica else None,
            "local": " ".join(f'{e.get("endereco_estabelecimento") or ""} {e.get("bairro_estabelecimento") or ""}'.split())
            if publica else None,
        })
    return sorted(unidades, key=lambda u: (u["tipo"], u["nome"] or ""))


# O CNES não usa acentos.
ACENTOS = dict(p.split(":") for p in (
    "farmacia:farmácia saude:saúde basica:básica clinica:clínica atencao:atenção indigena:indígena consultorio:consultório "
    "gestao:gestão regulacao:regulação imunizacao:imunização prevencao:prevenção doencas:doenças promocao:promoção "
    "vigilancia:vigilância movel:móvel diagnose:diagnose").split())


def nome_do_tipo(texto):
    frase = re.sub(r"[a-z]+", lambda m: ACENTOS.get(m[0], m[0]), texto.strip().lower()).replace("sadt", "SADT")
    return frase[:1].upper() + frase[1:]


def ler_leitos(linhas, codigo):
    """Leitos do mês mais recente do arquivo para um município (código de seis dígitos)."""
    meus = [x for x in csv.DictReader(linhas, delimiter=";") if x["CO_IBGE"] == codigo]
    if not meus:
        return None
    mes = max(x["COMP"] for x in meus)
    do_mes = [x for x in meus if x["COMP"] == mes]
    return {"mes": f"{mes[:4]}-{mes[4:]}", "total": sum(int(x["LEITOS_EXISTENTES"]) for x in do_mes),
            "sus": sum(int(x["LEITOS_SUS"]) for x in do_mes)}


EQUIPES = "https://relatorioaps-prd.saude.gov.br/cobertura/aps?unidadeGeografica=MUNICIPIO&coUf=13"
PRIMEIRO_ANO_EQUIPES = 2021


def ler_equipes(linhas):
    """{ano: equipes no último mês informado}."""
    anos = {}
    for x in sorted(linhas, key=lambda x: (x["nuComp"][3:], x["nuComp"][:2])):
        anos[x["nuComp"][3:]] = {"mes": int(x["nuComp"][:2]), "saude_da_familia": x["qtEsf"], "ribeirinhas": x["qtEsfr"],
                                 "atencao_primaria": x["qtEap20"] + x["qtEap30"]}
    return anos


def listar_estabelecimentos():
    todos = []
    for pagina in range(100):
        lote = baixar_json(f"{SAUDE}/estabelecimentos?codigo_municipio={MAUES[:6]}&limit=20&offset={pagina * 20}")["estabelecimentos"]
        todos += lote
        if len(lote) < 20:
            break
    return list({e["codigo_cnes"]: e for e in todos}.values())


def coletar_saude_rede():
    tipos = {t["codigo_tipo_unidade"]: t["descricao_tipo_unidade"]
             for t in baixar_json(f"{SAUDE}/tipounidades")["tipos_unidade"]}
    todos = listar_estabelecimentos()
    leitos = None
    for ano in (date.today().year, date.today().year - 1):
        with baixado(LEITOS.format(ano)) as tmp, zipfile.ZipFile(tmp) as z, z.open(z.namelist()[0]) as f:
            leitos = ler_leitos(io.TextIOWrapper(f, "latin-1"), MAUES[:6])
        if leitos:
            break
    return {"meta": meta("Ministério da Saúde, Cadastro Nacional de Estabelecimentos de Saúde (CNES)",
                         "https://cnes.datasus.gov.br/", date.today().year),
            "unidades": ler_unidades(todos, tipos), "leitos": leitos,
            "equipes": ler_equipes(baixar_json(f"{EQUIPES}&coMunicipio={MAUES[:6]}&nuCompInicio={PRIMEIRO_ANO_EQUIPES}01"
                                               f"&nuCompFim={date.today():%Y%m}"))}


def validar_saude_rede(doc):
    u = doc["unidades"]
    exigir(len(u) >= 10 and len({x["cnes"] for x in u}) == len(u), "CNES: poucas unidades ou repetidas")
    exigir(doc["equipes"] and all(0 < a["saude_da_familia"] < 200 for a in doc["equipes"].values()), "equipes fora do esperado")
    exigir(all(x["publica"] or (x["nome"] is None and x["local"] is None) for x in u), "CNES: dado de unidade privada exposto")
    exigir(doc["leitos"] is None or 0 <= doc["leitos"]["sus"] <= doc["leitos"]["total"] < 2000, "CNES: leitos fora do esperado")


# ---------- mapa: onde ficam as escolas e o atendimento de saúde ----------

# O Censo Escolar não publica coordenadas. O Ipea as reuniu com base no Catálogo de Escolas do INEP.
ESCOLAS_IPEA = "https://github.com/ipeaGIT/geobr/releases/download/v1.7.0/schools_2023.gpkg"
MALHA = f"https://servicodados.ibge.gov.br/api/v3/malhas/municipios/{MAUES}?qualidade=intermediaria&formato=application/vnd.geo%2Bjson"
ATENDEM = {1: "Posto de saúde", 2: "Centro de saúde", 5: "Hospital", 72: "Saúde indígena"}


def ler_ponto(geometria):
    """(longitude, latitude) de um ponto no formato GeoPackage, ou None se vazio."""
    if not geometria or geometria[3] >> 4 & 1:
        return None
    inicio = 8 + (0, 32, 48, 48, 64)[geometria[3] >> 1 & 7]
    ordem = "<" if geometria[inicio] else ">"
    return struct.unpack(ordem + "2d", geometria[inicio + 5:inicio + 21])


def dentro(ponto, anel):
    """O ponto está dentro do polígono? Conta quantas bordas uma linha para o leste cruza."""
    x, y = ponto
    return sum((y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1
               for (x1, y1), (x2, y2) in zip(anel, anel[1:])) % 2 == 1


def distancia_km(a, b):
    """Em linha reta, pela superfície da Terra. Pontos em (longitude, latitude)."""
    (lon1, lat1), (lon2, lat2) = [[math.radians(v) for v in p] for p in (a, b)]
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


def ler_atendimento(estabelecimentos, anel):
    locais = []
    for e in estabelecimentos:
        ponto = e.get("longitude_estabelecimento_decimo_grau"), e.get("latitude_estabelecimento_decimo_grau")
        publica = str(e.get("descricao_natureza_juridica_estabelecimento") or "").startswith("1")
        if e["codigo_tipo_unidade"] in ATENDEM and publica and not e.get("codigo_motivo_desabilitacao_estabelecimento") \
                and None not in ponto and dentro(ponto, anel):
            locais.append({"cnes": e["codigo_cnes"], "nome": " ".join(e["nome_fantasia"].split()), "tipo": ATENDEM[e["codigo_tipo_unidade"]],
                           "lon": round(ponto[0], 4), "lat": round(ponto[1], 4)})
    return sorted(locais, key=lambda u: u["nome"])


def coletar_locais():
    anel = max(baixar_json(MALHA)["features"][0]["geometry"]["coordinates"], key=len)
    atendimento = ler_atendimento(listar_estabelecimentos(), anel)
    exigir(atendimento, "nenhuma unidade de saúde com coordenadas")
    anterior = ler_json(DESTINO / "locais.json")
    if anterior and anterior["base_escolas"] == ESCOLAS_IPEA:  # arquivo de 100 MB que não muda
        pontos = anterior["pontos_escolas"]
    else:
        with baixado(ESCOLAS_IPEA) as tmp, contextlib.closing(sqlite3.connect(":memory:")) as banco:
            banco.deserialize(tmp.read())
            linhas = banco.execute("SELECT code_school, geom FROM schools_2023 WHERE abbrev_state = 'AM' AND name_muni = 'Maués'").fetchall()
        achados = {str(int(codigo)): ler_ponto(geometria) for codigo, geometria in linhas}
        pontos = {codigo: [round(v, 4) for v in p] for codigo, p in sorted(achados.items()) if p and dentro(p, anel)}
    return {"meta": meta("Ipea (geobr), INEP, Ministério da Saúde (CNES) e IBGE", "https://github.com/ipeaGIT/geobr", date.today().year),
            "base_escolas": ESCOLAS_IPEA, "contorno": anel, "pontos_escolas": pontos, "atendimento": atendimento}


def validar_locais(doc):
    exigir(len(doc["pontos_escolas"]) >= 100, "mapa: poucas escolas com coordenadas")
    exigir(len(doc["atendimento"]) >= 10, "mapa: poucas unidades de saúde com coordenadas")
    exigir(all(dentro(p, doc["contorno"]) for p in [*doc["pontos_escolas"].values(), *((u["lon"], u["lat"]) for u in doc["atendimento"])]),
           "mapa: ponto fora do município")


# ---------- emprego formal (Cadastro Central de Empresas) ----------

SECOES = "117897,116830,116880,116910,117296,117307,117329,117363,117484,117543,117555,117608,117666,117673,117714,117774,117788,117810,117838,117861"


def coletar_emprego():
    locais = "N6[" + ",".join(MUNICIPIOS) + "]"
    campos = {"706": "unidades", "707": "ocupados", "708": "assalariados", "10143": "salario_medio"}
    resposta = baixar_json(f'{IBGE}/9509/periodos/all/variaveis/{"|".join(campos)}?localidades={locais}')
    por_local = defaultdict(lambda: defaultdict(dict))
    for v in resposta:
        for s in v["resultados"][0]["series"]:
            for ano, valor in s["serie"].items():
                if re.fullmatch(r"\d+(\.\d+)?", valor):
                    por_local[s["localidade"]["id"]][ano][campos[v["id"]]] = float(valor) if "." in valor else int(valor)
    ano = max(por_local[MAUES])
    secoes = baixar_json(f"{IBGE}/9418/periodos/{ano}/variaveis/707?localidades=N6[{MAUES}]&classificacao=12762[{SECOES}]")
    setores = []
    for r in secoes[0]["resultados"]:
        codigo, nome = next(iter(r["classificacoes"][0]["categoria"].items()))
        valor = r["series"][0]["serie"][ano]
        # "X" é sigilo do IBGE (pouquíssimas empresas) e "-" é zero.
        if codigo != "117897" and valor.isdigit():
            setores.append({"nome": re.sub(r"^[A-U] ", "", nome), "pessoas": int(valor)})
    return {"meta": meta("IBGE, Cadastro Central de Empresas, tabelas 9509 e 9418", "https://sidra.ibge.gov.br/tabela/9509",
                         f"{min(por_local[MAUES])}-{ano}"),
            "municipios": [{"codigo": c, "nome": n, "anos": por_local[c]} for c, n in MUNICIPIOS.items()],
            "setores": {"ano": int(ano), "itens": sorted(setores, key=lambda s: -s["pessoas"])}}


def validar_emprego(doc):
    exigir([m["codigo"] for m in doc["municipios"]] == list(MUNICIPIOS), "emprego: municípios inesperados")
    for m in doc["municipios"]:
        exigir(m["anos"] and all(100 < a["ocupados"] < 100_000 and a["assalariados"] <= a["ocupados"] for a in m["anos"].values()),
               f'{m["nome"]}: emprego fora do esperado')
    exigir(doc["setores"]["itens"], "emprego: sem setores")


# ---------- emprego mês a mês (Novo CAGED) ----------

FTP_CAGED = ("ftp.mtps.gov.br", "pdet/microdados/NOVO CAGED")
PRIMEIRO_CAGED = "202501"  # o FTP é lento (uns 4 minutos por mês): a série não começa antes
SINAL_CAGED = {"MOV": 1, "FOR": 1, "EXC": -1}  # no prazo, fora do prazo e exclusões


def somar_caged(linhas, total, sinal):
    """Soma em total[competência][seção] = [admissões, desligamentos] as linhas de Maués."""
    for x in csv.DictReader(linhas, delimiter=";"):
        if x["município"] == MAUES[:6] and x["competênciamov"] >= PRIMEIRO_CAGED:
            par = total.setdefault(x["competênciamov"], {}).setdefault(x["seção"], [0, 0])
            par[0 if int(x["saldomovimentação"]) > 0 else 1] += sinal


def abrir_ftp():
    ftp = ftplib.FTP(FTP_CAGED[0], timeout=120, encoding="latin-1")
    ftp.login()
    ftp.cwd(FTP_CAGED[1])
    return ftp


def baixar_ftp(caminho, destino):
    """Retoma de onde parou: a conexão cai com frequência no meio dos arquivos grandes."""
    for tentativa in range(30):
        try:
            with abrir_ftp() as ftp:
                ftp.voidcmd("TYPE I")
                tamanho = ftp.size(caminho)
                if destino.tell() < tamanho:
                    ftp.retrbinary(f"RETR {caminho}", destino.write, rest=destino.tell() or None)
            exigir(destino.tell() == tamanho, f"{caminho}: download incompleto")
            destino.flush()
            return
        except (OSError, EOFError, ftplib.Error, ErroDados):
            if tentativa == 29:
                raise
            time.sleep(5)


def meses_caged():
    with abrir_ftp() as ftp:
        anos = [a for a in ftp.nlst() if re.fullmatch(r"20\d\d", a) and a >= PRIMEIRO_CAGED[:4]]
        return sorted(m.split("/")[-1] for a in anos for m in ftp.nlst(a) if m.split("/")[-1] >= PRIMEIRO_CAGED)


def resumir_caged(arquivos):
    meses, setores = defaultdict(lambda: [0, 0]), defaultdict(lambda: [0, 0])
    linhas = [(comp, secao, par) for competencias in arquivos.values() for comp, secoes in competencias.items()
              for secao, par in secoes.items()]
    recentes = sorted({comp for comp, _, _ in linhas})[-12:]
    for comp, secao, (admissoes, desligamentos) in linhas:
        for alvo in [meses[comp]] + ([setores[secao]] if comp in recentes else []):
            alvo[0] += admissoes
            alvo[1] += desligamentos
    return ({f"{c[:4]}-{c[4:]}": {"admissoes": a, "desligamentos": d} for c, (a, d) in sorted(meses.items())},
            {s: {"admissoes": a, "desligamentos": d} for s, (a, d) in sorted(setores.items())})


def documento_caged(arquivos):
    meses, setores = resumir_caged(arquivos)
    return {"meta": meta("Ministério do Trabalho e Emprego, Novo CAGED (microdados)",
                         "https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/estatisticas-trabalho/microdados-rais-e-caged",
                         f"{min(meses)[:4]}-{max(meses)[:4]}"),
            "meses": meses, "setores_12_meses": setores, "arquivos": arquivos}


def coletar_caged():
    # O 7-Zip ou o bsdtar abrem o .7z, que a biblioteca padrão não lê. O GitHub Actions já tem o 7z.
    if programa := shutil.which("7z"):
        extrair = [programa, "x", "-so"]
    else:
        programa = shutil.which("bsdtar")
        exigir(programa, "instale o 7-Zip ou o bsdtar para ler o CAGED")
        extrair = [programa, "-xOf"]
    anterior = ler_json(DESTINO / "caged.json")
    arquivos = dict(anterior["arquivos"]) if anterior else {}
    for mes in meses_caged():
        if mes in arquivos:
            continue
        total = {}
        for tipo, sinal in SINAL_CAGED.items():
            with tempfile.NamedTemporaryFile(suffix=".7z") as tmp:
                baixar_ftp(f"{mes[:4]}/{mes}/CAGED{tipo}{mes}.7z", tmp)
                with subprocess.Popen([*extrair, tmp.name], stdout=subprocess.PIPE) as p:
                    somar_caged(io.TextIOWrapper(p.stdout, "utf-8-sig"), total, sinal)
                exigir(p.returncode == 0, f"CAGED{tipo}{mes}: não foi possível abrir")
        arquivos[mes] = total
        # Guarda a cada mês: se cair depois, a próxima execução continua daqui.
        (DESTINO / "caged.json").write_text(json.dumps(documento_caged(arquivos), ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
        print(f"  CAGED {mes}", file=sys.stderr, flush=True)
    return documento_caged(arquivos)


def validar_caged(doc):
    meses = list(doc["meses"])
    esperado = [f"{a}-{m:02}" for a in range(int(PRIMEIRO_CAGED[:4]), 2100) for m in range(1, 13)][:len(meses)]
    exigir(len(meses) >= 12 and meses == esperado, "CAGED: meses faltando")
    exigir(all(0 <= v < 5000 for m in doc["meses"].values() for v in m.values()), "CAGED: valor fora do esperado")


# ---------- assistência social (MDS) ----------

MDS = "https://aplicacoes.mds.gov.br/sagi/servicos/misocial"
CAMPOS_MDS = {"familias_cadunico": "cadun_qtd_familias_cadastradas_i", "pessoas_cadunico": "cadun_qtd_pessoas_cadastradas_i",
              "familias_bolsa": "qtd_familias_beneficiarias_bolsa_familia_i", "repasse_bolsa": "valor_repassado_bolsa_familia_s"}


def ler_assistencia(documentos):
    """{ano: valores do último mês com dado}. Cada campo pode parar em um mês diferente."""
    anos = {}
    for d in sorted(documentos, key=lambda d: d["anomes_s"]):
        ano, mes = d["anomes_s"][:4], int(d["anomes_s"][4:])
        for campo, origem in CAMPOS_MDS.items():
            valor = d.get(origem)
            if valor not in (None, ""):
                anos.setdefault(ano, {})[campo] = {"mes": mes, "valor": round(float(valor))}
    return anos


def coletar_assistencia():
    municipios = []
    for codigo, nome in MUNICIPIOS.items():
        campos = ",".join(["anomes_s", *CAMPOS_MDS.values()])
        docs = baixar_json(f"{MDS}?q=codigo_ibge:{codigo[:6]}&wt=json&rows=1000&fl={campos}")["response"]["docs"]
        municipios.append({"codigo": codigo, "nome": nome, "anos": ler_assistencia(docs)})
    anos = sorted(municipios[0]["anos"])
    return {"meta": meta("Ministério do Desenvolvimento Social, Matriz de Informação Social (CadÚnico e Bolsa Família)",
                         "https://aplicacoes.mds.gov.br/sagi/portal/", f"{anos[0]}-{anos[-1]}"), "municipios": municipios}


def validar_assistencia(doc):
    exigir([m["codigo"] for m in doc["municipios"]] == list(MUNICIPIOS), "assistência: municípios inesperados")
    for m in doc["municipios"]:
        exigir(len(m["anos"]) >= 10, f'{m["nome"]}: poucos anos de assistência')
        exigir(all(0 <= v["valor"] < 200_000 for a in m["anos"].values() for c, v in a.items() if c != "repasse_bolsa"),
               f'{m["nome"]}: assistência fora do esperado')


# ---------- eleições (TSE) ----------

TSE = "https://cdn.tse.jus.br/estatistica/sead/odsele"
PRIMEIRA_ELEICAO = 2008


def linhas_tse(tipo, ano):
    """Linhas de Maués nas eleições ordinárias, dos arquivos do Amazonas e nacional (presidente)."""
    with baixado(f"{TSE}/{tipo}/{tipo}_{ano}.zip") as tmp, zipfile.ZipFile(tmp) as z:
        for nome in z.namelist():
            if nome.endswith(("_AM.csv", "_BR.csv")):
                with z.open(nome) as f:
                    for x in csv.DictReader(io.TextIOWrapper(f, "latin-1"), delimiter=";"):
                        # O arquivo de 2014 traz também a eleição suplementar de governador, de 2017: fica de fora.
                        if x["NM_MUNICIPIO"] == "MAUÉS" and x["NM_TIPO_ELEICAO"] == "Eleição Ordinária":
                            yield x


def somar_comparecimento(linhas):
    """Um registro por cargo e turno, somando as zonas eleitorais."""
    campos = {"aptos": "QT_APTOS", "comparecimento": "QT_COMPARECIMENTO", "abstencoes": "QT_ABSTENCOES",
              "brancos": "QT_VOTOS_BRANCOS"}
    soma = {}
    vistas = set()
    for x in linhas:
        chave = (x["DS_CARGO"].title(), int(x["NR_TURNO"]))
        linha = (*chave, x["NR_ZONA"], x.get("CD_ELEICAO"))
        if linha in vistas:  # a mesma linha aparece no arquivo estadual e no nacional
            continue
        vistas.add(linha)
        r = soma.setdefault(chave, {"cargo": chave[0], "turno": chave[1], **dict.fromkeys([*campos, "nulos"], 0)})
        for campo, coluna in campos.items():
            r[campo] += int(x[coluna])
        r["nulos"] += int(x.get("QT_TOTAL_VOTOS_NULOS") or x["QT_VOTOS_NULOS"])
    return [soma[k] for k in sorted(soma)]


def somar_prefeito(linhas):
    votos = {}
    for x in linhas:
        if x["DS_CARGO"].upper() != "PREFEITO":
            continue
        chave = (int(x["NR_TURNO"]), x["NM_URNA_CANDIDATO"].title(), x["SG_PARTIDO"])
        c = votos.setdefault(chave, {"turno": chave[0], "nome": chave[1], "partido": chave[2], "votos": 0,
                                     "eleito": x["DS_SIT_TOT_TURNO"] == "ELEITO"})
        c["votos"] += int(x["QT_VOTOS_NOMINAIS"])
    return sorted(votos.values(), key=lambda c: (c["turno"], -c["votos"]))


def coletar_eleicoes():
    anterior = ler_json(DESTINO / "eleicoes.json")
    prontas = {e["ano"]: e for e in anterior["eleicoes"]} if anterior else {}
    eleicoes = []
    for ano in range(PRIMEIRA_ELEICAO, date.today().year + 1, 2):
        # Uma eleição de anos anteriores não muda: não baixa de novo.
        if ano in prontas and ano < date.today().year:
            eleicoes.append(prontas[ano])
            continue
        if not existe(f"{TSE}/detalhe_votacao_munzona/detalhe_votacao_munzona_{ano}.zip"):
            continue
        comparecimento = somar_comparecimento(linhas_tse("detalhe_votacao_munzona", ano))
        exigir(comparecimento, f"eleições {ano}: Maués não aparece")
        prefeito = somar_prefeito(linhas_tse("votacao_candidato_munzona", ano)) if ano % 4 == 0 else []
        eleicoes.append({"ano": ano, "comparecimento": comparecimento, "prefeito": prefeito})
        print(f"  eleições {ano}", file=sys.stderr)
    return {"meta": meta("Tribunal Superior Eleitoral, Portal de Dados Abertos", "https://dadosabertos.tse.jus.br/",
                         f'{eleicoes[0]["ano"]}-{eleicoes[-1]["ano"]}'), "eleicoes": eleicoes}


def validar_eleicoes(doc):
    anos = [e["ano"] for e in doc["eleicoes"]]
    exigir(len(anos) >= 8 and anos == list(range(anos[0], anos[-1] + 1, 2)), "eleições: anos faltando")
    for e in doc["eleicoes"]:
        for c in e["comparecimento"]:
            exigir(10_000 < c["aptos"] < 100_000 and c["comparecimento"] + c["abstencoes"] <= c["aptos"],
                   f'eleições {e["ano"]} {c["cargo"]}: comparecimento fora do esperado')
        if e["ano"] % 4 == 0:
            exigir(sum(c["eleito"] for c in e["prefeito"]) == 1, f'eleições {e["ano"]}: esperava um prefeito eleito')


# ---------- votos por local de votação e seção (TSE) ----------

PRIMEIRA_SECAO = 2012  # o primeiro ano em que o TSE publica também os locais
CARGO_DA_SECAO = {0: "Prefeito", 2: "Governador"}  # resto do ano por 4


def linhas_do_zip(url):
    """Só as linhas de Maués: o arquivo de locais é do Brasil inteiro."""
    with baixado(url) as tmp, zipfile.ZipFile(tmp) as z:
        nome = next(n for n in z.namelist() if n.endswith(".csv"))
        with z.open(nome) as f:
            yield from (x for x in csv.DictReader(linhas_da_cidade(io.TextIOWrapper(f, "latin-1")), delimiter=";") if x["NM_MUNICIPIO"] == "MAUÉS")


def ler_locais(linhas):
    """{número do local: nome e ponto}. O TSE usa -1 quando não tem a localização."""
    locais = {}
    for x in linhas:
        ponto = [float(x.get(c, "-1").replace(",", ".") or -1) for c in ("NR_LONGITUDE", "NR_LATITUDE")]
        locais[x["NR_LOCAL_VOTACAO"]] = {"nome": " ".join(x["NM_LOCAL_VOTACAO"].split()),
                                         "ponto": [round(v, 4) for v in ponto] if -1 not in ponto and any(ponto) else None}
    return locais


def somar_secoes(linhas, cargo, locais):
    """Um bloco por turno: candidaturas na ordem dos votos e, em cada seção, os votos na mesma ordem, mais brancos e nulos."""
    turnos = {}
    for x in linhas:
        # Em 2016 a fonte escreve tudo em maiúsculas.
        if x["DS_CARGO"].title() != cargo or x["NM_TIPO_ELEICAO"].lower() != "eleição ordinária":
            continue
        t = turnos.setdefault(int(x["NR_TURNO"]), {"nomes": {}, "total": defaultdict(int), "secoes": defaultdict(lambda: defaultdict(int))})
        numero, votos = int(x["NR_VOTAVEL"]), int(x["QT_VOTOS"])
        if numero not in (95, 96):
            t["nomes"][numero] = " ".join(x["NM_VOTAVEL"].title().split())
            t["total"][numero] += votos
        t["secoes"][x["NR_LOCAL_VOTACAO"], int(x["NR_SECAO"])][numero] += votos
        # O arquivo de locais pode sair depois do de votos, que também traz o nome.
        locais.setdefault(x["NR_LOCAL_VOTACAO"], {"nome": " ".join(x["NM_LOCAL_VOTACAO"].split()), "ponto": None})
    saida = []
    for turno, t in sorted(turnos.items()):
        ordem = sorted(t["total"], key=lambda n: (-t["total"][n], n))
        por_local = defaultdict(list)
        for (local, secao), v in sorted(t["secoes"].items(), key=lambda i: i[0][1]):
            por_local[local].append([secao, *(v[n] for n in [*ordem, 95, 96])])
        saida.append({"turno": turno, "candidaturas": [{"numero": n, "nome": t["nomes"][n]} for n in ordem],
                      "locais": [{**locais[k], "secoes": s} for k, s in por_local.items()]})
    return saida


def herdar_pontos(eleicoes):
    """Local sem posição na fonte usa a do local de mesmo nome na eleição mais próxima. Em 2026 o TSE não publicou nenhuma."""
    for e in eleicoes:
        conhecidos = {l["nome"]: l["ponto"] for outra in sorted(eleicoes, key=lambda o: -abs(o["ano"] - e["ano"]))
                      for t in outra["turnos"] for l in t["locais"] if l["ponto"]}
        for t in e["turnos"]:
            for l in t["locais"]:
                l["ponto"] = l["ponto"] or conhecidos.get(l["nome"])
    return eleicoes


def coletar_secoes():
    anterior = ler_json(DESTINO / "secoes.json")
    prontas = {e["ano"]: e for e in anterior["eleicoes"]} if anterior else {}
    eleicoes = []
    for ano in range(PRIMEIRA_SECAO, date.today().year + 1, 2):
        if ano in prontas and ano < date.today().year:
            eleicoes.append(prontas[ano])
            continue
        votos = f"{TSE}/votacao_secao/votacao_secao_{ano}_AM.zip"
        if not existe(votos):
            continue
        locais = ler_locais(linhas_do_zip(f"{TSE}/eleitorado_locais_votacao/eleitorado_local_votacao_{ano}.zip"))
        cargo = CARGO_DA_SECAO[ano % 4]
        turnos = somar_secoes(linhas_do_zip(votos), cargo, locais)
        exigir(turnos, f"seções {ano}: Maués não aparece")
        eleicoes.append({"ano": ano, "cargo": cargo, "turnos": turnos})
        print(f"  seções {ano}", file=sys.stderr, flush=True)
    return {"meta": meta("Tribunal Superior Eleitoral, votação por seção", "https://dadosabertos.tse.jus.br/",
                         f'{eleicoes[0]["ano"]}-{eleicoes[-1]["ano"]}'), "eleicoes": herdar_pontos(eleicoes)}


def validar_secoes(doc):
    """Confere com o resultado oficial do município, que vem de outro arquivo do TSE."""
    oficiais = {e["ano"]: e["prefeito"] for e in ler_json(DESTINO / "eleicoes.json")["eleicoes"]}
    exigir(len(doc["eleicoes"]) >= 7, "seções: eleições faltando")
    for e in doc["eleicoes"]:
        for t in e["turnos"]:
            total = [sum(s[i + 1] for l in t["locais"] for s in l["secoes"]) for i in range(len(t["candidaturas"]))]
            exigir(len(t["locais"]) >= 15 and 8_000 < sum(total) < 60_000, f'seções {e["ano"]}: total fora do esperado')
            if e["cargo"] == "Prefeito":
                vencedor = max(c["votos"] for c in oficiais[e["ano"]] if c["turno"] == t["turno"])
                exigir(vencedor in total, f'seções {e["ano"]}: votos do primeiro lugar não batem com o resultado oficial')


# ---------- energia: horas sem luz (ANEEL) ----------

ANEEL = "https://dadosabertos.aneel.gov.br"
CONJUNTOS = f"{ANEEL}/api/3/action/datastore_search?resource_id=3f841488-80a8-42f2-a6ca-e0c593b228de&limit=100&q={MAUES}"
CONTINUIDADE = (f"{ANEEL}/dataset/d5f0712e-62f6-4736-8dff-9991f10758a7/resource/4493985c-baea-429c-9df5-3030422c71d7"
                "/download/indicadores-continuidade-coletivos-2020-2029.zip")


def somar_interrupcoes(linhas, conjuntos):
    """{ano: {conjunto, meses, horas (DEC), vezes (FEC)}}. Cada linha vem repetida na fonte."""
    valores = {}
    for x in csv.DictReader(linhas, delimiter=";"):
        if x["IdeConjUndConsumidoras"] in conjuntos and x["SigIndicador"] in ("DEC", "FEC"):
            chave = (x["AnoIndice"], x["DscConjUndConsumidoras"], x["SigIndicador"], int(x["NumPeriodoIndice"]))
            valores[chave] = float(x["VlrIndiceEnviado"].replace(",", ".") or 0)
    anos = {}
    for (ano, conjunto, sigla, mes), v in valores.items():
        a = anos.setdefault(ano, {"conjunto": conjunto.title().replace(" E ", " e "), "meses": 0, "horas": 0, "vezes": 0})
        exigir(a["conjunto"] == conjunto.title().replace(" E ", " e "), f"energia {ano}: dois conjuntos no mesmo ano")
        a["meses"] = max(a["meses"], mes)
        a["horas" if sigla == "DEC" else "vezes"] += v
    return {a: {**v, "horas": round(v["horas"], 1), "vezes": round(v["vezes"], 1)} for a, v in sorted(anos.items())}


def coletar_energia():
    conjuntos = {r["IdeConjUnidConsumidoras"] for r in baixar_json(CONJUNTOS)["result"]["records"] if r["CodMunicipio"] == MAUES}
    exigir(conjuntos, "energia: nenhum conjunto de Maués")
    with baixado(CONTINUIDADE) as tmp, zipfile.ZipFile(tmp) as z, z.open(z.namelist()[0]) as f:
        anos = somar_interrupcoes(io.TextIOWrapper(f, "utf-8-sig"), conjuntos)
    return {"meta": meta("ANEEL, Indicadores coletivos de continuidade (DEC e FEC)",
                         f"{ANEEL}/dataset/indicadores-coletivos-de-continuidade-dec-e-fec", f"{min(anos)}-{max(anos)}"),
            "anos": anos}


def validar_energia(doc):
    exigir(len(doc["anos"]) >= 4, "energia: poucos anos")
    exigir(all(1 <= a["meses"] <= 12 and 0 <= a["horas"] < 2000 and 0 <= a["vezes"] < 500 for a in doc["anos"].values()),
           "energia: valor fora do esperado")


# ---------- homicídios (Atlas da Violência, pelo Ipeadata) ----------

IPEA = "https://www.ipeadata.gov.br/api/odata4/ValoresSerie(SERCODIGO='{}')"


def ler_ipea(valores, codigos):
    """{código: {ano: valor}}. A API ignora o filtro, então a seleção é feita aqui."""
    saida = {c: {} for c in codigos}
    for v in valores:
        if v["TERCODIGO"] in saida and v["VALVALOR"] is not None and v["NIVNOME"] in ("Municípios", "Estados"):
            saida[v["TERCODIGO"]][v["VALDATA"][:4]] = round(v["VALVALOR"], 1)
    return saida


def coletar_seguranca():
    locais = {**MUNICIPIOS, "13": "Amazonas"}
    homicidios = ler_ipea(baixar_json(IPEA.format("AVIOL12_HOMIC"))["value"], locais)
    taxas = ler_ipea(baixar_json(IPEA.format("AVIOL12_THOMIC"))["value"], locais)
    anos = sorted(homicidios[MAUES])
    return {"meta": meta("Ipea e Fórum Brasileiro de Segurança Pública, Atlas da Violência",
                         "https://www.ipea.gov.br/atlasviolencia/", f"{anos[0]}-{anos[-1]}"),
            "locais": [{"nome": n, "homicidios": homicidios[c], "taxa": taxas[c]} for c, n in locais.items()]}


def validar_seguranca(doc):
    for x in doc["locais"]:
        exigir(len(x["homicidios"]) >= 20 and all(0 <= v < 10_000 for v in x["homicidios"].values()),
               f'{x["nome"]}: homicídios fora do esperado')


# ---------- veículos (Senatran) e internet em casa (Censo) ----------

VEICULOS = {"28120": "total", "28122": "automoveis", "28128": "motos", "28129": "motonetas", "28125": "caminhonetes"}
INTERNET = {"77584": "total", "77585": "sim"}


ANATEL = "https://www.anatel.gov.br/dadosabertos/paineis_de_dados/acessos"
# tipo: (arquivo ZIP, CSV de densidade dentro dele)
CONEXOES = {"banda_larga_fixa": ("acessos_banda_larga_fixa", "Densidade_Banda_Larga_Fixa.csv"),
            "celular": ("acessos_telefonia_movel", "Densidade_Telefonia_Movel.csv")}


class Remoto(io.RawIOBase):
    """Arquivo no servidor lido aos pedaços: tira um CSV de poucos MB de um ZIP de vários GB."""

    def __init__(self, url):
        self.url, self.pos = url, 0
        with self.pedir(0, 0) as r:
            self.tamanho = int(r.headers["Content-Range"].split("/")[1])

    def pedir(self, inicio, fim):
        pedido = urllib.request.Request(self.url, headers={"User-Agent": "maues-em-dados", "Range": f"bytes={inicio}-{fim}"})
        r = urllib.request.urlopen(pedido, timeout=120)
        exigir(r.status == 206, f"{self.url}: o servidor não entregou só o pedaço pedido")
        return r

    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, distancia, origem=0):
        self.pos = (0, self.pos, self.tamanho)[origem] + distancia
        return self.pos

    def readinto(self, destino):
        if self.pos >= self.tamanho:
            return 0
        with self.pedir(self.pos, min(self.tamanho, self.pos + len(destino)) - 1) as r:
            dados = r.read()
        destino[:len(dados)] = dados
        self.pos += len(dados)
        return len(dados)


def ler_densidade(linhas):
    """{código: {ano: densidade no último mês informado}}."""
    meses = defaultdict(dict)
    for x in csv.DictReader(linhas, delimiter=";"):
        # A fonte publica zero quando o dado do município falta (celular, 2023 a 2025).
        if x["Código IBGE"] in MUNICIPIOS and float(x["Densidade"].replace(",", ".")) > 0:
            meses[x["Código IBGE"]][int(x["Ano"]), int(x["Mês"])] = round(float(x["Densidade"].replace(",", ".")), 1)
    return {c: {str(ano): {"mes": mes, "valor": v} for (ano, mes), v in sorted(m.items())} for c, m in meses.items()}


def coletar_conexoes():
    saida = {}
    for tipo, (arquivo, membro) in CONEXOES.items():
        remoto = io.BufferedReader(Remoto(f"{ANATEL}/{arquivo}.zip"), 1 << 20)
        with zipfile.ZipFile(remoto) as z, z.open(membro) as f:
            saida[tipo] = ler_densidade(io.TextIOWrapper(f, "utf-8-sig"))
    return saida


def coletar_infraestrutura():
    curtos = {c[:6]: c for c in MUNICIPIOS}
    frota = defaultdict(lambda: defaultdict(dict))
    for indicador in baixar_json(f'https://servicodados.ibge.gov.br/api/v1/pesquisas/22/indicadores/{"|".join(VEICULOS)}'
                                 f'/resultados/{"|".join(curtos)}'):
        for r in indicador["res"]:
            for ano, valor in r["res"].items():
                if valor and valor.isdigit():
                    frota[curtos[r["localidade"]]][ano][VEICULOS[str(indicador["id"])]] = int(valor)
    resposta = baixar_json(f'{IBGE}/10201/periodos/2022/variaveis/13436?localidades=N6[{",".join(MUNICIPIOS)}]'
                           f'&classificacao=2072[{",".join(INTERNET)}]|133[95278]')
    internet = defaultdict(dict)
    for r in resposta[0]["resultados"]:
        codigo = next(k for c in r["classificacoes"] if c["id"] == "2072" for k in c["categoria"])
        for s in r["series"]:
            internet[s["localidade"]["id"]][INTERNET[codigo]] = int(s["serie"]["2022"])
    anos = sorted(frota[MAUES])
    conexoes = coletar_conexoes()
    return {"meta": meta("IBGE (frota da Senatran e Censo 2022, tabela 10201) e Anatel (densidade de acessos)",
                         "https://cidades.ibge.gov.br/brasil/am/maues/pesquisa/22/0",
                         "-".join((min(todos := [*anos, *(a for t in conexoes.values() for a in t[MAUES])]), max(todos)))),
            "municipios": [{"codigo": c, "nome": n, "frota": {a: frota[c][a] for a in sorted(frota[c])}, "internet": internet[c],
                            "conexoes": {tipo: porlocal[c] for tipo, porlocal in conexoes.items()}}
                           for c, n in MUNICIPIOS.items()]}


def validar_infraestrutura(doc):
    exigir([m["codigo"] for m in doc["municipios"]] == list(MUNICIPIOS), "infraestrutura: municípios inesperados")
    for m in doc["municipios"]:
        exigir(len(m["frota"]) >= 10 and all(0 < a["total"] < 200_000 for a in m["frota"].values()), f'{m["nome"]}: frota inválida')
        exigir(all(m["conexoes"][t] and all(0 <= a["valor"] < 300 for a in m["conexoes"][t].values()) for t in CONEXOES),
               f'{m["nome"]}: conexões inválidas')
        exigir(0 < m["internet"]["sim"] < m["internet"]["total"], f'{m["nome"]}: internet inválida')


# ---------- escolas dos vizinhos (último Censo Escolar) ----------

def coletar_vizinhos():
    links = listar_links()
    ano = max(links)
    anterior = ler_json(DESTINO / "vizinhos.json")
    if anterior and anterior["meta"]["ano_referencia"] == ano:
        return anterior
    with baixado(links[ano]) as tmp:
        municipios = []
        for codigo, nome in MUNICIPIOS.items():
            tmp.seek(0)
            escolas = escolas_ativas(ler_zip(tmp, codigo), ano, nome)
            municipios.append({"codigo": codigo, "nome": nome, **resumir(escolas, ano)})
    return {"meta": meta("INEP, Microdados do Censo Escolar da Educação Básica", links[ano], ano), "municipios": municipios}


def validar_vizinhos(doc):
    exigir([m["codigo"] for m in doc["municipios"]] == list(MUNICIPIOS), "vizinhos: municípios inesperados")
    exigir(all(m["escolas"] > 20 and m["matriculas"] > 1000 for m in doc["municipios"]), "vizinhos: escolas fora do esperado")


# ---------- repasses federais e emendas (Portal da Transparência) ----------

CGU = "https://portaldatransparencia.gov.br/download-de-dados"
PRIMEIRO_REPASSE = 2022
MESES_REVISTOS = 3  # a CGU corrige os meses mais novos


def tipo_de_repasse(x):
    acao, funcao = x["NOME AÇÃO"].upper(), x["NOME FUNÇÃO"]
    if "FUNDEB" in acao:
        return "Fundeb"
    if "FUNDO DE PARTICIPACAO DOS MUNICIPIOS" in acao:
        return "Fundo de Participação dos Municípios"
    if funcao == "Saúde":
        return "Saúde"
    if funcao == "Assistência social":
        return "Assistência social"
    if funcao == "Educação" or "SALARIO-EDUCACAO" in acao:
        return "Merenda, transporte e outros da educação"
    if re.search(r"PETROLEO|RECURSOS MINERAIS|RECURSOS HIDRICOS|DOMINIO ECONOMICO|TERRITORIAL RURAL|ROYALT|\bIOF\b", acao):
        return "Royalties e impostos divididos"
    return "Outros repasses"


def do_municipio(nome):
    """Só órgãos municipais. A fonte também lista pessoas, comércios e escolas estaduais da cidade."""
    return bool(re.search(r"\bMUNICIP(IO|AL)\b|PREFEITURA|SERVICO AUTONOMO DE AGUA", nome.upper()))


def linhas_da_cidade(linhas):
    """Cabeçalho e linhas que citam Maués: ler o CSV do Brasil inteiro leva minutos."""
    linhas = iter(linhas)
    yield next(linhas)
    yield from (x for x in linhas if "MAUES" in x or "MAUÉS" in x)


def somar_repasses(linhas):
    soma = defaultdict(float)
    for x in csv.DictReader(linhas_da_cidade(linhas), delimiter=";"):
        if x["UF"] == "AM" and x["NOME MUNICÍPIO"].strip() == "MAUES" and do_municipio(x["NOME FAVORECIDO"]):
            soma[tipo_de_repasse(x)] += float(x["VALOR TRANSFERIDO"].replace(",", "."))
    return {k: round(v, 2) for k, v in sorted(soma.items())}


def somar_emendas(linhas):
    """Uma linha por emenda e ano de pagamento, só com o que chegou a órgãos municipais."""
    soma = defaultdict(float)
    for x in csv.DictReader(linhas_da_cidade(linhas), delimiter=";"):
        if x["UF Favorecido"] == "AM" and x["Município Favorecido"] == "MAUÉS" and x["Tipo Favorecido"] == "Pessoa Jurídica" \
                and do_municipio(x["Favorecido"]):
            chave = (x["Ano/Mês"][:4], x["Nome do Autor da Emenda"].strip(), x["Tipo de Emenda"].strip(), x["Favorecido"].strip())
            soma[chave] += float(x["Valor Recebido"].replace(",", "."))
    return [{"ano": int(a), "autor": autor, "tipo": tipo, "destino": destino, "valor": round(v, 2)}
            for (a, autor, tipo, destino), v in sorted(soma.items(), key=lambda i: (-int(i[0][0]), -i[1])) if v > 0]


def abrir_cgu(caminho):
    """Zip do Portal, ou None se ainda não existe. Ele responde 405 a quem pede rápido demais: um por vez, com espera."""
    pedido = urllib.request.Request(f"{CGU}/{caminho}", headers={"User-Agent": "maues-em-dados"})
    for espera in (10, 120, 300):
        time.sleep(espera)
        try:
            with urllib.request.urlopen(pedido, timeout=60) as r:
                return zipfile.ZipFile(io.BytesIO(r.read()))
        except OSError as erro:
            if getattr(erro, "code", None) in (403, 404):
                return None
            falha = erro
    raise ErroDados(f"não foi possível acessar {CGU}/{caminho}: {falha}")


def coletar_repasses():
    hoje = date.today()
    anterior = ler_json(DESTINO / "repasses.json")
    valores = dict(anterior["meses"]) if anterior else {}
    with abrir_cgu("emendas-parlamentares/UNICO") as z, z.open("EmendasParlamentares_PorFavorecido.csv") as f:
        emendas = somar_emendas(io.TextIOWrapper(f, "latin-1"))
    # O mês em curso está pela metade. Do mais novo para o mais velho: se o Portal recusar, falta só o começo.
    meses = [f"{a}-{m:02}" for a in range(PRIMEIRO_REPASSE, hoje.year + 1) for m in range(1, 13) if (a, m) < (hoje.year, hoje.month)][::-1]
    for i, mes in enumerate(meses):
        if mes in valores and i >= MESES_REVISTOS:
            continue
        try:
            arquivo = abrir_cgu(f"transferencias/{mes.replace('-', '')}")
        except ErroDados as erro:
            if i < MESES_REVISTOS or len(valores) < 24:
                raise
            print(f"aviso: repasses antes de {min(valores)} ficam para a próxima coleta: {erro}", file=sys.stderr)
            break
        if arquivo is None:
            exigir(i < 2, f"repasses: o Portal não tem {mes}")  # os mais novos demoram a sair
            continue
        with arquivo as z, z.open(z.namelist()[0]) as f:
            valores[mes] = somar_repasses(io.TextIOWrapper(f, "latin-1"))
        print(f"  repasses {mes}", file=sys.stderr, flush=True)
    valores = dict(sorted(valores.items()))
    return {"meta": meta("Controladoria-Geral da União, Portal da Transparência", "https://portaldatransparencia.gov.br/download-de-dados",
                         f"{min(valores)[:4]}-{max(valores)[:4]}"),
            "meses": valores, "emendas": emendas}


def validar_repasses(doc):
    meses = list(doc["meses"])
    todos = [f"{a}-{m:02}" for a in range(PRIMEIRO_REPASSE, 2100) for m in range(1, 13)]
    exigir(len(meses) >= 24 and meses == todos[todos.index(meses[0]):][:len(meses)], "repasses: meses faltando")
    for mes, tipos in doc["meses"].items():
        # Todo mês tem FPM: sem ele, o nome do município ou da ação mudou.
        exigir(tipos.get("Fundo de Participação dos Municípios", 0) > 0, f"repasses {mes}: sem o Fundo de Participação")
        exigir(1_000_000 < sum(tipos.values()) < 200_000_000, f"repasses {mes}: total fora do esperado")
    exigir(doc["emendas"] and all(set(e) == {"ano", "autor", "tipo", "destino", "valor"} and do_municipio(e["destino"]) for e in doc["emendas"]),
           "emendas: destino que não é órgão municipal")


# ---------- para que foi cada emenda, e o que já foi declarado como feito ----------

ESPECIAIS = "https://api.transferegov.gestao.gov.br/transferenciasespeciais"


def dia_iso(texto):
    return "-".join(reversed(texto.split("/"))) if re.fullmatch(r"\d\d/\d\d/\d{4}", texto) else None


def ler_especiais(planos, relatorios):
    """Emendas que caem direto na conta da prefeitura.

    O texto livre do objeto fica de fora de propósito: em Maués ele traz acusações a pessoas pelo nome.
    """
    mais_novo = {}
    for r in sorted(relatorios, key=lambda r: r["data_e_hora_relatorio_gestao_novo"]):
        mais_novo[r["id_plano_acao"]] = r
    saida = []
    for p in planos:
        r = mais_novo.get(p["id_plano_acao"])
        areas = re.findall(r"/ \d+-([^,]+)", p["codigo_descricao_areas_politicas_publicas_plano_acao"] or "")
        saida.append({
            "ano": p["ano_plano_acao"], "autor": p["nome_parlamentar_emenda_plano_acao"].strip().upper(), "areas": [a.strip() for a in areas],
            "valor": round(p["valor_custeio_plano_acao"] + p["valor_investimento_plano_acao"], 2), "impedida": p["situacao_plano_acao"] == "IMPEDIDO",
            "executado": r and round(r["valor_executado_relatorio_gestao_novo"], 2), "declarado_em": r and r["data_e_hora_relatorio_gestao_novo"][:10]})
    return sorted(saida, key=lambda e: (-e["ano"], -e["valor"]))


def ler_convenios(linhas):
    unicos = {x["Número Convênio"]: x for x in csv.DictReader(linhas_da_cidade(linhas), delimiter=";") if x["Convenente"].strip() == "MUNICIPIO DE MAUES"}
    return sorted(({"numero": n, "publicado": dia_iso(x["Data Publicação Convênio"]), "objeto": x["Objeto Convênio"].strip(),
                    "valor": float(x["Valor Convênio"].replace(",", "."))} for n, x in unicos.items()), key=lambda c: c["publicado"] or "", reverse=True)


def ler_parcerias(linhas):
    """O código da parceria pode aparecer em mais de uma emenda: cada linha é uma parte do dinheiro."""
    return sorted(({"autor": x["Autor da Emenda"].strip(), "destino": x["Beneficiário (Ente Recebedor)"].strip(), "objeto": " ".join(x["Objeto"].split()),
                    "situacao": x["Situação da Parceria"].strip(), "inicio": dia_iso(x["Início Período Execução"]), "fim": dia_iso(x["Fim Período Execução"]),
                    "valor": float(x["Valor (R$)"].replace(",", "."))}
                   for x in csv.DictReader(linhas_da_cidade(linhas), delimiter=";") if x["UF"] == "AM" and x["Município"] == "MAUÉS"
                   and do_municipio(x["Beneficiário (Ente Recebedor)"])), key=lambda p: p["inicio"] or "", reverse=True)


def coletar_emendas():
    planos = baixar_json(f"{ESPECIAIS}/plano_acao_especial?cnpj_beneficiario_plano_acao=eq.{CNPJ_PREFEITURA}")
    exigir(planos, "emendas: a prefeitura não aparece no TransfereGov")
    relatorios = baixar_json(f"{ESPECIAIS}/relatorio_gestao_novo_especial?id_plano_acao=in.({','.join(str(p['id_plano_acao']) for p in planos)})")
    with abrir_cgu("emendas-parlamentares/UNICO") as z:
        with z.open("EmendasParlamentares_Convenios.csv") as f:
            convenios = ler_convenios(io.TextIOWrapper(f, "latin-1"))
        with z.open("EmendasParlamentares_Parcerias.csv") as f:
            parcerias = ler_parcerias(io.TextIOWrapper(f, "latin-1"))
    especiais = ler_especiais(planos, relatorios)
    return {"meta": meta("TransfereGov e Portal da Transparência (CGU)", "https://portaldatransparencia.gov.br/download-de-dados/emendas-parlamentares",
                         f"{min(c['publicado'] for c in convenios if c['publicado'])[:4]}-{date.today().year}"),
            "especiais": especiais, "convenios": convenios, "parcerias": parcerias}


def validar_emendas(doc):
    exigir(doc["especiais"] and doc["convenios"] and doc["parcerias"], "emendas: uma das listas veio vazia")
    exigir(all(0 < e["valor"] < 50_000_000 for lista in ("especiais", "convenios", "parcerias") for e in doc[lista]), "emendas: valor fora do esperado")
    exigir(all(set(e) == {"ano", "autor", "areas", "valor", "impedida", "executado", "declarado_em"} for e in doc["especiais"]), "emendas: campo inesperado")
    exigir(all(e["executado"] is None or 0 <= e["executado"] <= e["valor"] * 1.5 for e in doc["especiais"]), "emendas: executado fora do esperado")


# ---------- compras da prefeitura (PNCP) ----------

PNCP = "https://pncp.gov.br/api/consulta/v1/contratacoes/publicacao"
CNPJ_PREFEITURA = "04282869000127"
PRIMEIRA_COMPRA = 2024  # ano em que a Lei 14.133 passou a valer sozinha
MODALIDADES = {4: "Concorrência", 5: "Concorrência", 6: "Pregão", 7: "Pregão", 8: "Dispensa", 9: "Inexigibilidade", 12: "Credenciamento"}
TRIMESTRES_REVISTOS = 4  # o resultado sai meses depois da publicação


def pedir_pncp(url):
    """O PNCP é lento e recusa pedidos seguidos: um por vez, com espera."""
    pedido = urllib.request.Request(url, headers={"User-Agent": "maues-em-dados", "Accept": "application/json"})
    for tentativa in range(6):
        try:
            with urllib.request.urlopen(pedido, timeout=90) as r:
                return json.loads(r.read() or b"{}")  # 204: nenhuma compra
        except OSError as erro:
            codigo = getattr(erro, "code", None)
            if tentativa == 5 or (codigo and codigo < 500 and codigo != 429):
                raise
            time.sleep(15 * (tentativa + 1))


def ler_compra(x):
    objeto = re.sub(r"^\s*\[[^\]]*\]\s*-?\s*", "", x["objetoCompra"])  # "[LICITANET] - "
    objeto = re.sub(r"\d{3}\.?\d{3}\.?\d{3}-\d{2}", "[CPF omitido]", " ".join(objeto.split()))
    return {"id": f'{x["anoCompra"]}/{x["sequencialCompra"]}', "data": x["dataPublicacaoPncp"][:10], "modalidade": MODALIDADES[x["modalidadeId"]],
            "objeto": objeto, "estimado": x["valorTotalEstimado"], "homologado": x["valorTotalHomologado"],
            "registro_de_precos": bool(x["srp"]), "situacao": x["situacaoCompraNome"]}


def coletar_compras():
    hoje = date.today()
    anterior = ler_json(DESTINO / "compras.json")
    trimestres = dict(anterior["trimestres"]) if anterior else {}
    todos = [(a, t) for a in range(PRIMEIRA_COMPRA, hoje.year + 1) for t in range(4) if date(a, t * 3 + 1, 1) <= hoje]
    for a, t in todos:
        nome = f"{a}-T{t + 1}"
        if nome in trimestres and (a, t) not in todos[-TRIMESTRES_REVISTOS:]:
            continue
        inicio, fim = date(a, t * 3 + 1, 1), date(a, t * 3 + 3, calendar.monthrange(a, t * 3 + 3)[1])
        compras = {}
        for modalidade in MODALIDADES:
            for pagina in range(1, 100):
                doc = pedir_pncp(f"{PNCP}?dataInicial={inicio:%Y%m%d}&dataFinal={fim:%Y%m%d}&codigoModalidadeContratacao={modalidade}"
                                 f"&cnpj={CNPJ_PREFEITURA}&uf=AM&pagina={pagina}&tamanhoPagina=50")
                for x in doc.get("data", []):
                    exigir(x["orgaoEntidade"]["cnpj"] == CNPJ_PREFEITURA, "PNCP: devolveu compra de outro órgão")
                    compras[x["numeroControlePNCP"]] = ler_compra(x)
                if pagina >= doc.get("totalPaginas", 0):
                    break
        trimestres[nome] = sorted(compras.values(), key=lambda c: c["data"])
        print(f"  compras {nome}: {len(compras)}", file=sys.stderr, flush=True)
    return {"meta": meta("Portal Nacional de Contratações Públicas (PNCP)", "https://pncp.gov.br/app/editais?q=maues",
                         f"{PRIMEIRA_COMPRA}-{hoje.year}"),
            "cnpj": CNPJ_PREFEITURA, "trimestres": dict(sorted(trimestres.items()))}


def validar_compras(doc):
    compras = [c for t in doc["trimestres"].values() for c in t]
    exigir(len(compras) >= 10 and len({c["id"] for c in compras}) == len(compras), "compras: poucas ou repetidas")
    exigir(all(c["objeto"] and (c["homologado"] or 0) >= 0 and (c["estimado"] or 0) >= 0 for c in compras), "compras: valor ou objeto inválido")


# ---------- quedas bruscas ----------

def quedas_bruscas(doc, limite=0.5):
    """Avisa quando o último valor de uma série anual cai mais que `limite`: costuma ser erro de coleta.

    Só avisa, não impede: em município pequeno uma queda dessas também pode ser real.
    """
    avisos = []

    def olhar(valor, caminho):
        if isinstance(valor, list):
            for i, item in enumerate(valor):
                olhar(item, f'{caminho}/{item.get("nome", i) if isinstance(item, dict) else i}')
        elif isinstance(valor, dict):
            anos = sorted(k for k in valor if re.fullmatch(r"(19|20)\d\d", str(k)))
            numeros = [valor[a] for a in anos if isinstance(valor[a], (int, float)) and not isinstance(valor[a], bool)]
            # O ano corrente está incompleto: cair é o esperado.
            if len(anos) >= 2 and len(numeros) == len(anos) and int(anos[-1]) < date.today().year:
                antes, depois = numeros[-2:]
                if antes > 20 and depois < antes * (1 - limite):
                    avisos.append(f"{caminho}: caiu de {antes} para {depois} entre {anos[-2]} e {anos[-1]}")
            for k, v in valor.items():
                olhar(v, f"{caminho}/{k}")

    olhar(doc, "")
    return avisos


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
    "saude_rede": (coletar_saude_rede, validar_saude_rede),
    "emprego": (coletar_emprego, validar_emprego),
    "assistencia": (coletar_assistencia, validar_assistencia),
    "caged": (coletar_caged, validar_caged),
    "eleicoes": (coletar_eleicoes, validar_eleicoes),
    "secoes": (coletar_secoes, validar_secoes),
    "energia": (coletar_energia, validar_energia),
    "seguranca": (coletar_seguranca, validar_seguranca),
    "infraestrutura": (coletar_infraestrutura, validar_infraestrutura),
    "vizinhos": (coletar_vizinhos, validar_vizinhos),
    "repasses": (coletar_repasses, validar_repasses),
    "emendas": (coletar_emendas, validar_emendas),
    "compras": (coletar_compras, validar_compras),
    "locais": (coletar_locais, validar_locais),
}


def main(argumentos):
    pedidas = [a for a in argumentos if a != "--validar"] or list(PARTES)
    exigir(set(pedidas) <= set(PARTES), f"partes válidas: {', '.join(PARTES)}")
    falhas = []
    for nome in pedidas:
        coletar, validar = PARTES[nome]
        arquivo = DESTINO / f"{nome}.json"
        inicio, deu_certo = time.monotonic(), False
        try:
            if "--validar" in argumentos:
                doc = ler_json(arquivo)
                exigir(doc, f"falta {arquivo.name}")
                validar(doc)
            else:
                doc = coletar()
                validar(doc)
                arquivo.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
                deu_certo = True
        except Exception as erro:  # uma fonte fora do ar ou que mudou de formato não derruba as outras
            falhas.append(nome)
            print(f"ERRO em {nome}: {type(erro).__name__}: {erro}", file=sys.stderr)
            continue
        finally:
            if "--validar" not in argumentos:
                registrar_coleta(nome, time.monotonic() - inicio, deu_certo)
        for aviso in quedas_bruscas(doc):
            print(f"aviso: {nome}: {aviso}")
        print(f"{nome}: dados válidos")
    exigir(not falhas, f"falharam e não foram alteradas: {', '.join(falhas)}")


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except ErroDados as erro:
        sys.exit(f"ERRO: {erro}")
