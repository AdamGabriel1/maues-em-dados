"""Só confere se os endereços usados na coleta respondem, sem baixar os arquivos.

  python scripts/verificar_fontes.py
  python scripts/verificar_fontes.py --gravar   também registra o dia em public/data/monitor.json

Sai com código 1 se algum falhar, para o GitHub avisar antes da coleta do mês.
"""
import json
import sys
import urllib.request

import coletar_escolas as e
import coletar_municipio as c

# Um endereço leve por fonte. Alguns servidores recusam HEAD, por isso o GET com leitura de poucos bytes.
ENDERECOS = {
    "INEP, Censo Escolar": e.PAGINA,
    "IBGE": f"{c.IBGE}/6579/metadados",
    "IBGE, frota": "https://servicodados.ibge.gov.br/api/v1/pesquisas/22/periodos",
    "Tesouro (Siconfi)": f"{c.SICONFI}?an_exercicio=2024&no_anexo=DCA-Anexo%20I-C&id_ente={c.MAUES}",
    "ANA": f"{c.ANA}?WSDL",
    "INPE": f"{c.INPE}/anual/Brasil_sat_ref/",
    "DataSUS (TabNet)": c.TABNET,
    "CNES": f"{c.SAUDE}/tipounidades",
    "Leitos": c.LEITOS.format(2025),
    "MDS": f"{c.MDS}?q=codigo_ibge:{c.MAUES[:6]}&rows=1&wt=json",
    "TSE": f"{c.TSE}/detalhe_votacao_munzona/detalhe_votacao_munzona_2024.zip",
    "ANEEL": c.CONJUNTOS,
    "Atenção primária": f"{c.EQUIPES}&coMunicipio={c.MAUES[:6]}&nuCompInicio=202501&nuCompFim=202501",
    "Anatel": f"{c.ANATEL}/acessos_banda_larga_fixa.zip",
    "CAGED": "ftp://ftp.mtps.gov.br/pdet/microdados/NOVO%20CAGED/Leia-me.txt",
    "Portal da Transparência": f"{c.CGU}/transferencias/202401",
    "TransfereGov": f"{c.ESPECIAIS}/plano_acao_especial?limit=1",
    "PNCP": f"https://pncp.gov.br/api/pncp/v1/orgaos/{c.CNPJ_PREFEITURA}",
    "Ipeadata": "https://www.ipeadata.gov.br/api/odata4/Metadados('AVIOL12_THOMIC')",
}


def responde(url):
    pedido = urllib.request.Request(url, headers={"User-Agent": "maues-em-dados"})
    with urllib.request.urlopen(pedido, timeout=60) as r:
        r.read(100)


def verificar(enderecos=ENDERECOS, pedir=responde):
    falhas = []
    for nome, url in enderecos.items():
        for tentativa in range(2):
            try:
                pedir(url)
                print(f"ok    {nome}")
                break
            except OSError as erro:
                if tentativa:
                    falhas.append(nome)
                    print(f"FALHA {nome}: {erro}")
    return falhas


DIAS_GUARDADOS = 90


def registrar(anterior, falhas, hoje, enderecos=ENDERECOS):
    """Guarda, para cada dia verificado, só os nomes das fontes que não responderam."""
    dias = {**(anterior["dias"] if anterior else {}), hoje: falhas}
    dias = dict(sorted(dias.items())[-DIAS_GUARDADOS:])
    return {"meta": c.meta("Maués em Dados, verificação automática", "https://github.com/AdamGabriel1/maues-em-dados", f"{min(dias)[:4]}-{hoje[:4]}"),
            "fontes": list(enderecos), "dias": dias}


if __name__ == "__main__":
    falhas = verificar()
    if "--gravar" in sys.argv:
        arquivo = c.DESTINO / "monitor.json"
        doc = registrar(c.ler_json(arquivo), falhas, c.date.today().isoformat())
        arquivo.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    if falhas:
        sys.exit(f"sem resposta: {', '.join(falhas)}")
