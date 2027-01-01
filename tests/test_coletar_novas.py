"""Testes da leitura das fontes de saúde, assistência, eleições, energia, violência e receita."""
import io
import sys
import unittest
from contextlib import redirect_stdout
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "scripts"))
import coletar_municipio as c
import verificar_fontes


class Saude(unittest.TestCase):
    def test_nao_publica_nome_nem_endereco_de_unidade_privada(self):
        base = {"codigo_tipo_unidade": 1, "nome_fantasia": "  MARIA  SILVA ", "endereco_estabelecimento": "RUA A",
                "numero_telefone_estabelecimento": "92 99999-0000"}
        unidades = c.ler_unidades([
            {**base, "codigo_cnes": 1, "descricao_natureza_juridica_estabelecimento": "2062", "descricao_esfera_administrativa": "MUNICIPAL"},
            {**base, "codigo_cnes": 2, "descricao_natureza_juridica_estabelecimento": "1244"},
            {**base, "codigo_cnes": 3, "codigo_motivo_desabilitacao_estabelecimento": "01"},
        ], {1: "POSTO DE SAUDE "})
        self.assertEqual(unidades[0]["tipo"], "Posto de saúde")
        self.assertEqual([(u["cnes"], u["nome"], u["local"]) for u in unidades], [(1, None, None), (2, "MARIA SILVA", "RUA A")])
        self.assertNotIn("99999", str(unidades))

    def test_leitos_do_mes_mais_recente(self):
        csv = "COMP;CO_IBGE;LEITOS_EXISTENTES;LEITOS_SUS\n202601;130290;50;40\n202602;130290;10;8\n202602;130290;5;5\n202602;999999;7;7\n"
        self.assertEqual(c.ler_leitos(io.StringIO(csv), "130290"), {"mes": "2026-02", "total": 15, "sus": 13})
        self.assertIsNone(c.ler_leitos(io.StringIO(csv), "000000"))


class Dinheiro(unittest.TestCase):
    def test_repasses_so_de_orgaos_municipais_de_maues(self):
        cab = "UF;NOME MUNICÍPIO;NOME FUNÇÃO;NOME AÇÃO;NOME FAVORECIDO;VALOR TRANSFERIDO\n"
        linhas = ["AM;MAUES;Educação;COMPLEMENTACAO DO FUNDEB;MUNICIPIO DE MAUES;10,50", "AM;MAUES;Encargos especiais;TRANSFERENCIA AO FUNDEB;MUNICIPIO DE MAUES;1,00",
                  "AM;MAUES;Encargos especiais;TRANSFERENCIA AO FUNDO DE PARTICIPACAO DOS MUNICIPIOS - FPM;MUNICIPIO DE MAUES;5,00",
                  "AM;MAUES;Encargos especiais;COTAS DO SALARIO-EDUCACAO;MUNICIPIO DE MAUES;3,00",
                  "AM;MAUES;Saúde;PISO;FUNDO MUNICIPAL DE SAUDE - FMS;2,00", "AM;MAUES;Saúde;PISO;FULANO MAUES LTDA;900,00",
                  "AM;MANAUS;Saúde;PISO;FUNDO MUNICIPAL DE SAUDE MAUES;900,00"]
        self.assertEqual(c.somar_repasses(io.StringIO(cab + "\n".join(linhas))),
                         {"Fundeb": 11.5, "Fundo de Participação dos Municípios": 5, "Merenda, transporte e outros da educação": 3, "Saúde": 2})

    def test_emendas_nao_publicam_pessoas_nem_comercios(self):
        cab = "Ano/Mês;Nome do Autor da Emenda;Tipo de Emenda;Favorecido;Tipo Favorecido;UF Favorecido;Município Favorecido;Valor Recebido\n"
        linhas = ["202601;X;Individual;MUNICIPIO DE MAUES;Pessoa Jurídica;AM;MAUÉS;10,00", "202602;X;Individual;MUNICIPIO DE MAUES;Pessoa Jurídica;AM;MAUÉS;5,00",
                  "202602;X;Individual;MARIA DE TAL;Pessoa Fisica;AM;MAUÉS;5,00", "202602;X;Individual;LOJA LTDA;Pessoa Jurídica;AM;MAUÉS;5,00"]
        self.assertEqual(c.somar_emendas(io.StringIO(cab + "\n".join(linhas))),
                         [{"ano": 2026, "autor": "X", "tipo": "Individual", "destino": "MUNICIPIO DE MAUES", "valor": 15}])

    def test_compra_sem_prefixo_do_sistema_e_sem_cpf(self):
        compra = c.ler_compra({"objetoCompra": "[LICITANET] -  Locação de  imóvel de FULANO, CPF 123.456.789-00", "anoCompra": 2026, "sequencialCompra": 7, "modalidadeId": 8,
                               "dataPublicacaoPncp": "2026-01-19T23:24:45", "valorTotalEstimado": 1, "valorTotalHomologado": None, "srp": False, "situacaoCompraNome": "Divulgada no PNCP"})
        self.assertEqual((compra["id"], compra["objeto"], compra["data"]), ("2026/7", "Locação de imóvel de FULANO, CPF [CPF omitido]", "2026-01-19"))

    def test_repasses_recusa_mes_faltando(self):
        meses = {f"{a}-{m:02}": {"Fundo de Participação dos Municípios": 2e6} for a in (2024, 2025) for m in range(1, 13)}
        emendas = [{"ano": 2025, "autor": "X", "tipo": "Y", "destino": "MUNICIPIO DE MAUES", "valor": 1}]
        c.validar_repasses({"meses": meses, "emendas": emendas})
        del meses["2025-03"]
        with self.assertRaises(c.ErroDados):
            c.validar_repasses({"meses": {**meses, "2026-01": meses["2024-01"]}, "emendas": emendas})


class Mapa(unittest.TestCase):
    ANEL = [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]

    def test_ponto_do_geopackage(self):
        import struct
        ponto = struct.pack("<BI2d", 1, 1, -57.7, -3.4)
        self.assertEqual(c.ler_ponto(b"GP\0\1" + b"\0" * 4 + ponto), (-57.7, -3.4))
        self.assertEqual(c.ler_ponto(b"GP\0\3" + b"\0" * 36 + ponto), (-57.7, -3.4))
        self.assertIsNone(c.ler_ponto(b"GP\0\x11" + b"\0" * 4 + ponto))

    def test_so_unidade_publica_que_atende_dentro_do_municipio(self):
        def unidade(cnes, tipo=2, natureza="1244", lon=5, **extra):
            return {"codigo_cnes": cnes, "codigo_tipo_unidade": tipo, "descricao_natureza_juridica_estabelecimento": natureza, "nome_fantasia": "UBS  X",
                    "longitude_estabelecimento_decimo_grau": lon, "latitude_estabelecimento_decimo_grau": 5, **extra}
        lista = [unidade(1), unidade(2, tipo=43), unidade(3, natureza="2062"), unidade(4, lon=50), unidade(5, lon=None),
                 unidade(6, codigo_motivo_desabilitacao_estabelecimento="01")]
        self.assertEqual(c.ler_atendimento(lista, self.ANEL), [{"cnes": 1, "nome": "UBS X", "tipo": "Centro de saúde", "lon": 5, "lat": 5}])


class Secoes(unittest.TestCase):
    def test_soma_por_secao_na_ordem_dos_votos(self):
        def v(secao, numero, votos, tipo="Eleição Ordinária", cargo="Prefeito", local="10"):
            return {"DS_CARGO": cargo, "NM_TIPO_ELEICAO": tipo, "NR_TURNO": "1", "NR_VOTAVEL": numero, "QT_VOTOS": votos, "NM_VOTAVEL": "ANA  LIMA" if numero == "13" else "BIA",
                    "NR_LOCAL_VOTACAO": local, "NM_LOCAL_VOTACAO": "Posto  B", "NR_SECAO": secao}
        linhas = [v("2", "13", "5"), v("2", "15", "9"), v("1", "13", "3", tipo="ELEIÇÃO ORDINÁRIA", cargo="PREFEITO"), v("2", "95", "1"), v("2", "96", "4"),
                  v("2", "13", "99", tipo="Eleição Suplementar"), v("2", "13", "99", cargo="Vereador"), v("7", "15", "1", local="11")]
        [t] = c.somar_secoes(linhas, "Prefeito", {"10": {"nome": "Escola", "ponto": [1, 2]}})
        self.assertEqual(t["candidaturas"], [{"numero": 15, "nome": "Bia"}, {"numero": 13, "nome": "Ana Lima"}])
        self.assertEqual(t["locais"], [{"nome": "Escola", "ponto": [1, 2], "secoes": [[1, 0, 3, 0, 0], [2, 9, 5, 1, 4]]},
                                       {"nome": "Posto B", "ponto": None, "secoes": [[7, 1, 0, 0, 0]]}])

    def test_posicao_vem_da_eleicao_mais_proxima(self):
        e = lambda ano, ponto: {"ano": ano, "turnos": [{"locais": [{"nome": "A", "ponto": ponto}]}]}
        r = c.herdar_pontos([e(2012, [1, 1]), e(2022, [2, 2]), e(2026, None)])
        self.assertEqual([x["turnos"][0]["locais"][0]["ponto"] for x in r], [[1, 1], [2, 2], [2, 2]])

    def test_local_sem_posicao(self):
        base = {"NR_LOCAL_VOTACAO": "1", "NM_LOCAL_VOTACAO": "A  B"}
        self.assertIsNone(c.ler_locais([{**base, "NR_LATITUDE": "-1", "NR_LONGITUDE": "-1"}])["1"]["ponto"])
        self.assertEqual(c.ler_locais([{**base, "NR_LATITUDE": "-3.39641", "NR_LONGITUDE": "-57.70869"}])["1"], {"nome": "A B", "ponto": [-57.7087, -3.3964]})


class Emendas(unittest.TestCase):
    def test_vale_o_relatorio_mais_novo_e_o_texto_livre_nao_passa(self):
        plano = {"id_plano_acao": 1, "ano_plano_acao": 2023, "nome_parlamentar_emenda_plano_acao": "Fulano", "situacao_plano_acao": "CIENTE",
                 "codigo_descricao_areas_politicas_publicas_plano_acao": "15-Urbanismo / 451-Infraestrutura Urbana , 10-Saúde / 301-Atenção Básica",
                 "valor_custeio_plano_acao": 10.0, "valor_investimento_plano_acao": 5.5, "objeto_executor": "acusação a Beltrano"}
        r = lambda dia, v: {"id_plano_acao": 1, "data_e_hora_relatorio_gestao_novo": dia + "T10:00:00", "valor_executado_relatorio_gestao_novo": v}
        [e, impedida] = c.ler_especiais([plano, {**plano, "id_plano_acao": 2, "ano_plano_acao": 2022, "situacao_plano_acao": "IMPEDIDO"}], [r("2026-07-01", 8.0), r("2025-07-01", 2.0)])
        self.assertEqual(e, {"ano": 2023, "autor": "FULANO", "areas": ["Infraestrutura Urbana", "Atenção Básica"], "valor": 15.5, "impedida": False,
                             "executado": 8.0, "declarado_em": "2026-07-01"})
        self.assertEqual((impedida["impedida"], impedida["executado"]), (True, None))


class Assistencia(unittest.TestCase):
    def test_fica_o_ultimo_mes_de_cada_campo(self):
        r = c.ler_assistencia([
            {"anomes_s": "202412", "cadun_qtd_familias_cadastradas_i": 20},
            {"anomes_s": "202401", "cadun_qtd_familias_cadastradas_i": 10, "valor_repassado_bolsa_familia_s": "1100.0"},
        ])
        self.assertEqual(r, {"2024": {"familias_cadunico": {"mes": 12, "valor": 20}, "repasse_bolsa": {"mes": 1, "valor": 1100}}})


class Eleicoes(unittest.TestCase):
    def linha(self, zona, **extra):
        return {"DS_CARGO": "PREFEITO", "NR_TURNO": "1", "NR_ZONA": zona, "CD_ELEICAO": "1", "QT_APTOS": "10",
                "QT_COMPARECIMENTO": "8", "QT_ABSTENCOES": "2", "QT_VOTOS_BRANCOS": "1", "QT_VOTOS_NULOS": "1", **extra}

    def test_soma_zonas_e_ignora_linha_repetida(self):
        r = c.somar_comparecimento([self.linha("5"), self.linha("6"), self.linha("5")])
        self.assertEqual((r[0]["aptos"], r[0]["comparecimento"], len(r)), (20, 16, 1))

    def test_votos_para_prefeito(self):
        base = {"DS_CARGO": "Prefeito", "NR_TURNO": "1", "SG_PARTIDO": "X"}
        r = c.somar_prefeito([
            {**base, "NM_URNA_CANDIDATO": "ANA", "QT_VOTOS_NOMINAIS": "3", "DS_SIT_TOT_TURNO": "ELEITO"},
            {**base, "NM_URNA_CANDIDATO": "ANA", "QT_VOTOS_NOMINAIS": "4", "DS_SIT_TOT_TURNO": "ELEITO"},
            {**base, "NM_URNA_CANDIDATO": "BIA", "QT_VOTOS_NOMINAIS": "9", "DS_SIT_TOT_TURNO": "NÃO ELEITO"},
            {**base, "DS_CARGO": "Vereador"},
        ])
        self.assertEqual([(x["nome"], x["votos"], x["eleito"]) for x in r], [("Bia", 9, False), ("Ana", 7, True)])


class EnergiaEViolencia(unittest.TestCase):
    def test_linha_repetida_nao_conta_duas_vezes(self):
        cab = "IdeConjUndConsumidoras;DscConjUndConsumidoras;SigIndicador;AnoIndice;NumPeriodoIndice;VlrIndiceEnviado\n"
        linhas = "1;BAIXO;DEC;2025;1;2,5\n1;BAIXO;DEC;2025;1;2,5\n1;BAIXO;DEC;2025;2;,5\n1;BAIXO;FEC;2025;1;1\n9;OUTRO;DEC;2025;1;99\n"
        self.assertEqual(c.somar_interrupcoes(io.StringIO(cab + linhas), {"1"}),
                         {"2025": {"conjunto": "Baixo", "meses": 2, "horas": 3.0, "vezes": 1.0}})

    def test_ipea_filtra_o_municipio(self):
        v = [{"TERCODIGO": "13", "VALVALOR": 1.04, "VALDATA": "2020-01-01", "NIVNOME": "Estados"},
             {"TERCODIGO": "13", "VALVALOR": 9, "VALDATA": "2020-01-01", "NIVNOME": "AMC 70-00"}]
        self.assertEqual(c.ler_ipea(v, ["13"]), {"13": {"2020": 1.0}})


class Receita(unittest.TestCase):
    def conta(self, codigo, valor, coluna="Receitas Brutas Realizadas"):
        return {"conta": f"{codigo}.0.0 - x", "valor": valor, "coluna": coluna}

    def test_origens_descontam_deducoes_e_nao_contam_as_contas_filhas(self):
        o = c.ler_origens([self.conta("1.7.1.0.00", 100), self.conta("1.7.1.1.00", 60),
                           self.conta("1.7.1.0.00", 10, "Deduções - FUNDEB"), self.conta("1.7.5.0.00", 5)], 100)
        self.assertEqual((o["Transferências da União"], o["Fundeb e outras transferências"], o["Outras receitas"]), (90, 5, 5))

    def test_ano_que_nao_fecha_fica_sem_divisao(self):
        self.assertIsNone(c.ler_origens([], 100))


class Caged(unittest.TestCase):
    CABECALHO = "competênciamov;município;seção;saldomovimentação\n"

    def test_exclusao_desconta_e_outros_municipios_ficam_fora(self):
        total = {}
        c.somar_caged(io.StringIO(self.CABECALHO + "202501;130290;G;1\n202501;130290;G;1\n202501;130290;G;-1\n202501;355030;G;1\n202401;130290;G;1\n"), total, 1)
        c.somar_caged(io.StringIO(self.CABECALHO + "202501;130290;G;1\n"), total, -1)
        self.assertEqual(total, {"202501": {"G": [1, 1]}})

    def test_resumo_soma_os_arquivos(self):
        meses, setores = c.resumir_caged({"202501": {"202501": {"G": [3, 1]}}, "202502": {"202501": {"F": [1, 0]}, "202502": {"G": [0, 2]}}})
        self.assertEqual(meses["2025-01"], {"admissoes": 4, "desligamentos": 1})
        self.assertEqual(setores["G"], {"admissoes": 3, "desligamentos": 3})


class AnatelEEquipes(unittest.TestCase):
    def test_densidade_fica_com_o_ultimo_mes_do_ano(self):
        csv = "Ano;Mês;Código IBGE;Densidade\n2025;12;1302900;10,26\n2025;3;1302900;9\n2025;12;0000000;50\n"
        self.assertEqual(c.ler_densidade(io.StringIO(csv)), {"1302900": {"2025": {"mes": 12, "valor": 10.3}}})

    def test_equipes_do_ultimo_mes(self):
        base = {"qtEsfr": 1, "qtEap20": 2, "qtEap30": 3}
        r = c.ler_equipes([{**base, "nuComp": "12/2025", "qtEsf": 9}, {**base, "nuComp": "01/2025", "qtEsf": 5}])
        self.assertEqual(r["2025"], {"mes": 12, "saude_da_familia": 9, "ribeirinhas": 1, "atencao_primaria": 5})


class Quedas(unittest.TestCase):
    def test_avisa_queda_forte_no_ultimo_ano_fechado(self):
        self.assertEqual(len(c.quedas_bruscas({"municipios": [{"nome": "Maués", "anos": {"2020": 100, "2021": 10}}]})), 1)
        self.assertEqual(c.quedas_bruscas({"anos": {"2020": 100, "2021": 80}}), [])
        self.assertEqual(c.quedas_bruscas({"anos": {"2020": 100, str(c.date.today().year): 1}}), [])


class Monitor(unittest.TestCase):
    def test_lista_so_o_que_nao_responde(self):
        def pedir(url):
            if url == "b":
                raise OSError("fora")
        with redirect_stdout(io.StringIO()):
            self.assertEqual(verificar_fontes.verificar({"A": "a", "B": "b"}, pedir), ["B"])

    def test_registro_guarda_um_por_dia_e_descarta_os_antigos(self):
        doc = verificar_fontes.registrar({"dias": {f"2025-{m:02}-{d:02}": [] for m in (1, 2, 3, 4) for d in range(1, 29)}}, ["B"], "2025-04-28")
        self.assertEqual((len(doc["dias"]), doc["dias"]["2025-04-28"]), (verificar_fontes.DIAS_GUARDADOS, ["B"]))
        self.assertEqual(list(verificar_fontes.registrar(None, [], "2026-01-01")["dias"]), ["2026-01-01"])


if __name__ == "__main__":
    unittest.main()
