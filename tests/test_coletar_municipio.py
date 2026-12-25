"""Testes da leitura e da validação de população, orçamento e rios."""
import sys
import unittest
import xml.etree.ElementTree as ET
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "scripts"))
import coletar_municipio as c


def mes(data, consistencia, media, **cotas):
    x = "".join(f"<{k}>{v}</{k}>" for k, v in cotas.items())
    return (f"<SerieHistorica><DataHora>{data}</DataHora><NivelConsistencia>{consistencia}</NivelConsistencia>"
            f"<MediaDiaria>{media}</MediaDiaria>{x}</SerieHistorica>")


def despesa(conta, valor, coluna="Despesas Liquidadas"):
    return {"conta": conta, "valor": valor, "coluna": coluna}


class Rio(unittest.TestCase):
    def test_prefere_consistido_e_media_diaria(self):
        r = ET.fromstring("<r>" + mes("2020-01-01 07:00", 1, 0, Cota01=1) + mes("2020-01-01 00:00", 1, 1, Cota01=2)
                          + mes("2020-01-01 00:00", 2, 1, Cota01=3) + "</r>")
        self.assertEqual(c.ler_historico(r), {date(2020, 1, 1): 3.0})

    def test_sem_media_pronta_usa_a_media_das_leituras(self):
        r = ET.fromstring("<r>" + mes("2020-01-01 07:00", 1, 0, Cota01=10) + mes("2020-01-01 17:00", 1, 0, Cota01=20) + "</r>")
        self.assertEqual(c.ler_historico(r)[date(2020, 1, 1)], 15.0)

    def test_dia_inexistente_e_erro(self):
        with self.assertRaises(c.ErroDados):
            c.ler_historico(ET.fromstring("<r>" + mes("2021-02-01", 1, 1, Cota30=5) + "</r>"))

    def test_mediana_ignora_leitura_absurda_do_sensor(self):
        leituras = "".join(f"<DadosHidrometereologicos><DataHora>2026-12-01 0{i}:00:00</DataHora><Nivel>{n}</Nivel>"
                           "</DadosHidrometereologicos>" for i, n in enumerate((100, 101, 9999)))
        self.assertEqual(c.ler_telemetria(ET.fromstring(f"<r>{leituras}</r>")), {date(2026, 12, 1): 101.0})

    def test_reguas_diferentes_nao_se_misturam(self):
        inicio = date(2000, 1, 1)
        historico = {inicio + timedelta(i): 100.0 for i in range(365 * 20)}
        ultimo = max(historico)
        self.assertEqual(c.montar_estacao("16250000", historico, {ultimo: 104.0})["recente"][-1], [ultimo.isoformat(), 100])
        with self.assertRaises(c.ErroDados):
            c.montar_estacao("16250000", historico, {ultimo: 400.0})


class Chuva(unittest.TestCase):
    def test_mes_incompleto_fica_sem_total(self):
        cheio = {f"Chuva{d:02}": 1.5 for d in range(1, 31)}
        r = ET.fromstring("<r>" + mes("2020-04-01", 1, 0, **cheio) + mes("2020-06-01", 1, 0, **{**cheio, "Chuva30": ""}) + "</r>")
        self.assertEqual(c.ler_chuva(r), {"2020": [None] * 3 + [45.0] + [None] * 8})

    def test_prefere_consistido_so_se_estiver_completo(self):
        bruto, consistido = ({f"Chuva{d:02}": v for d in range(1, 31)} for v in (1, 2))
        for faltando, esperado in ({}, 60.0), ({"Chuva09": ""}, 30.0):
            r = ET.fromstring("<r>" + mes("2020-04-01", 2, 0, **{**consistido, **faltando}) + mes("2020-04-01", 1, 0, **bruto) + "</r>")
            self.assertEqual(c.ler_chuva(r)["2020"][3], esperado)


class Orcamento(unittest.TestCase):
    def test_soma_das_funcoes_precisa_bater(self):
        itens = [despesa("Despesas Exceto Intraorçamentárias", 30.0), despesa("10 - Saúde", 10.0), despesa("12 - Educação", 20.0),
                 despesa("10.301 - Atenção Básica", 10.0), despesa("FU10 - Demais Subfunções", 1.0),
                 despesa("Despesas Intraorçamentárias", 5.0), despesa("10 - Saúde", 99.0, "Despesas Empenhadas")]
        self.assertEqual(c.ler_despesas(itens, "teste"), (30.0, {"Saúde": 10.0, "Educação": 20.0}))
        with self.assertRaises(c.ErroDados):
            c.ler_despesas(itens[:2], "teste")

    def test_deducao_com_qualquer_sinal(self):
        for sinal in (1, -1):
            itens = [despesa("1.0.0.0.00.0.0 - Receitas Correntes", 100.0, "Receitas Brutas Realizadas"),
                     despesa("1.0.0.0.00.0.0 - Receitas Correntes", sinal * 10.0, "Deduções - FUNDEB"),
                     despesa("1.7.0.0.00.0.0 - Transferências Correntes", 80.0, "Receitas Brutas Realizadas"),
                     despesa("1.7.0.0.00.0.0 - Transferências Correntes", sinal * 10.0, "Deduções - FUNDEB")]
            self.assertEqual(c.ler_receitas(itens, "teste"), (90.0, 70.0))


class Queimadas(unittest.TestCase):
    def test_filtra_satelite_estado_e_soma_por_mes(self):
        csv_mensal = ["data_hora_gmt,satelite,municipio,estado",
                      "2026-09-02 17:00:00,AQUA_M-T,MAUÉS,AMAZONAS",
                      "2026-09-03 17:00:00,NOAA-20,MAUÉS,AMAZONAS",
                      "2026-09-04 17:00:00,AQUA_M-T,PARINTINS,PARÁ",
                      "2026-10-05 17:00:00,AQUA_M-T,OUTRA,AMAZONAS"]
        meses = {codigo: {} for codigo in c.MUNICIPIOS}
        self.assertEqual(c.contar_focos(csv_mensal, meses, c.SATELITE), "2026-10-05")
        self.assertEqual(meses[c.MAUES]["2026"], [0] * 8 + [1, 0, 0, 0])
        self.assertEqual(meses["1303403"], {})


class Arquivos(unittest.TestCase):
    def test_dados_publicados_passam_na_validacao(self):
        for nome, (_, validar) in c.PARTES.items():
            validar(c.ler_json(c.DESTINO / f"{nome}.json"))


if __name__ == "__main__":
    unittest.main()
