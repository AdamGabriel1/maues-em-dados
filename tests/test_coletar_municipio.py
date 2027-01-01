"""Testes da leitura e da validação de população, orçamento e rios."""
import io
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET
from contextlib import redirect_stderr, redirect_stdout
from datetime import date, timedelta
from pathlib import Path
from unittest.mock import patch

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


def categoria(nome, valor):
    return {"classificacoes": [{"categoria": {"1": nome}}], "series": [{"localidade": {"id": "1302900"}, "serie": {"2022": valor}}]}


class Saneamento(unittest.TestCase):
    def test_agua_soma_a_mesma_forma_com_e_sem_ligacao_a_rede(self):
        resposta = [{"resultados": [
            categoria("Possui ligação à rede geral e a utiliza como forma principal", "10"),
            categoria("Possui ligação à rede geral, mas utiliza principalmente outra forma", "3"),
            categoria("Possui ligação à rede geral, mas utiliza principalmente outra forma - Poço profundo ou artesiano", "3"),
            categoria("Não possui ligação com a rede geral - Fonte, nascente ou mina", "2"),
            categoria("Não possui ligação com a rede geral - Rios, açudes, córregos, lagos e igarapés", "4"),
            categoria("Não possui ligação com a rede geral - Carro-pipa", "-"),
        ]}]
        self.assertEqual(c.agrupar_agua(c.categorias(resposta)["1302900"]), {"rede": 10, "poco": 5, "rio": 4, "outra": 0})


class Economia(unittest.TestCase):
    def test_setor_nao_publicado_fica_nulo(self):
        def variavel(codigo, serie):
            return {"id": codigo, "resultados": [{"series": [{"serie": serie}]}]}
        resposta = [variavel("37", {"2021": "10", "2022": "12"}), variavel("513", {"2021": "4", "2022": "..."})]
        self.assertEqual(c.pib_por_ano(resposta), [{"ano": 2021, "total": 10000, "agropecuaria": 4000},
                                                   {"ano": 2022, "total": 12000, "agropecuaria": None}])


class Ideb(unittest.TestCase):
    def test_acha_o_cabecalho_tecnico_e_ignora_ano_sem_nota(self):
        linhas = [
            {"A": "Ministério da Educação"},
            {"B": "CO_MUNICIPIO", "D": "REDE", "E": "VL_OBSERVADO_2023", "F": "VL_OBSERVADO_2025", "G": "VL_PROJECAO_2021"},
            {"B": "1302900", "D": "Pública", "E": "-", "F": "5,44", "G": "9"},
            {"B": "9999999", "D": "Pública", "E": "4", "F": "4"},
        ]
        self.assertEqual(c.ler_ideb(linhas), {"1302900": {"Pública": {"2025": 5.4}}})

    def test_planilha_sem_cabecalho_e_erro(self):
        with self.assertRaises(c.ErroDados):
            c.ler_ideb([{"A": "outra coisa"}])


class Saude(unittest.TestCase):
    def test_vacinacao_le_so_os_anos_da_tabela(self):
        html = """data.addRows([ [' Total' ,{v: 59.7 ,f: '59,70'} ] , ["2019" ,{v: 60.0128 ,f: '60,01'} ] ]);"""
        self.assertEqual(c.ler_vacinacao(html), {"2019": 60.0})

    def test_filtro_ignorado_pelo_tabnet_e_erro(self):
        serie = {v: {str(a): 90.0 for a in c.ANOS_VACINACAO} for v in c.VACINAS}
        doc = {"locais": [{"nome": n, "vacinas": serie} for n in c.LOCAIS_VACINACAO]}
        with self.assertRaisesRegex(c.ErroDados, "filtro"):
            c.validar_vacinacao(doc)

    def test_mortalidade_ignora_ano_sem_valor(self):
        resposta = [{"res": [{"localidade": "13", "res": {"2024": "-", "2023": "17.09"}}]}]
        self.assertEqual(c.ler_mortalidade(resposta), {"13": {"2023": 17.09}})


class Isolamento(unittest.TestCase):
    def test_falha_de_uma_fonte_nao_impede_as_outras(self):
        def quebra():
            raise KeyError("mudou")
        chamadas = []
        partes = {"a": (quebra, chamadas.append), "b": (lambda: {"ok": 1}, chamadas.append)}
        with tempfile.TemporaryDirectory() as pasta, patch.object(c, "PARTES", partes), patch.object(c, "DESTINO", Path(pasta)), patch.object(c, "registrar_coleta"), \
                redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()):
            with self.assertRaisesRegex(c.ErroDados, "a$"):
                c.main([])
            self.assertEqual([p.name for p in Path(pasta).iterdir()], ["b.json"])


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
