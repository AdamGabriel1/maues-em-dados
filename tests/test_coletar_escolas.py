"""Testes da limpeza e da validação. Rodar: python -m unittest discover tests"""
import copy
import io
import json
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "scripts"))
import coletar_escolas as c


def linha(codigo="1", **mudancas):
    base = {
        "NU_ANO_CENSO": "2024", "CO_MUNICIPIO": "1302900", "NO_MUNICIPIO": "Maués",
        "CO_ENTIDADE": codigo, "NO_ENTIDADE": "ESCOLA  SÃO JOSÉ ", "TP_SITUACAO_FUNCIONAMENTO": "1",
        "TP_DEPENDENCIA": "3", "TP_LOCALIZACAO": "2", "TP_LOCALIZACAO_DIFERENCIADA": "0",
        "NU_TELEFONE": "99999999", "QT_MAT_BAS": "100", "QT_MAT_INF": "20", "QT_MAT_FUND": "60",
        "QT_MAT_MED": "0", "QT_MAT_EJA": "10",
        **{coluna: "0" for coluna in c.INFRA.values()},
    }
    return {**base, **mudancas}


def csv_de(linhas):
    colunas = list(linhas[0])
    texto = ";".join(colunas) + "\n" + "".join(";".join(l[k] for k in colunas) + "\n" for l in linhas)
    return texto.encode("latin-1")


def zip_de(arquivos):
    saida = io.BytesIO()
    with zipfile.ZipFile(saida, "w") as z:
        for nome, conteudo in arquivos.items():
            z.writestr(nome, conteudo)
    saida.seek(0)
    return saida


class Leitura(unittest.TestCase):
    def test_filtra_maues_e_preserva_acentos(self):
        outra = linha("2", CO_MUNICIPIO="1302603", NO_MUNICIPIO="Manaus")
        z = zip_de({"x/dados/microdados_ed_basica_2024.csv": csv_de([linha(), outra])})
        linhas = c.ler_zip(z)
        self.assertEqual([l["CO_ENTIDADE"] for l in linhas], ["1"])
        self.assertEqual(linhas[0]["NO_MUNICIPIO"], "Maués")

    def test_aceita_extensao_maiuscula_como_em_2020(self):
        z = zip_de({"x/microdados_ed_basica_2020.CSV": csv_de([linha()])})
        self.assertEqual(len(c.ler_zip(z)), 1)

    def test_junta_as_tabelas_do_formato_de_2025(self):
        escola = linha()
        matricula = {k: escola.pop(k) for k in list(escola) if k.startswith("QT_MAT")}
        matricula |= {"CO_ENTIDADE": "1", "CO_MUNICIPIO": "1302900"}
        z = zip_de({"d/Tabela_Escola_2025_V2.csv": csv_de([escola]),
                    "d/Tabela_Matricula_2025_V2.csv": csv_de([matricula])})
        self.assertEqual(c.ler_zip(z)[0]["QT_MAT_BAS"], "100")

    def test_formato_desconhecido_falha(self):
        with self.assertRaises(c.ErroDados):
            c.ler_zip(zip_de({"novo_formato.csv": csv_de([linha()])}))


class Limpeza(unittest.TestCase):
    def test_limpa_nome_e_nao_leva_telefone(self):
        escola = c.limpar(linha(), 2024)
        self.assertEqual(escola["nome"], "ESCOLA SÃO JOSÉ")
        self.assertEqual(escola["rede"], "Municipal")
        self.assertEqual(escola["zona"], "Rural")
        self.assertNotIn("99999999", json.dumps(escola))

    def test_vazio_nao_vira_zero(self):
        escola = c.limpar(linha(IN_INTERNET=""), 2024)
        self.assertIsNone(escola["infra"]["internet"])

    def test_erros_de_fonte_interrompem(self):
        for mudanca in ({"NU_ANO_CENSO": "2023"}, {"TP_DEPENDENCIA": "9"}, {"TP_LOCALIZACAO": ""},
                        {"QT_MAT_BAS": ""}, {"QT_MAT_BAS": "dez"}, {"QT_MAT_BAS": "-1"},
                        {"IN_INTERNET": "5"}, {"QT_MAT_FUND": "500"}, {"NO_ENTIDADE": " "},
                        {"NO_MUNICIPIO": "Manaus"}):
            with self.subTest(mudanca), self.assertRaises(c.ErroDados):
                c.limpar(linha(**mudanca), 2024)

    def test_coluna_ausente_falha(self):
        sem = linha()
        del sem["QT_MAT_BAS"]
        with self.assertRaises(c.ErroDados):
            c.limpar(sem, 2024)


class Resumo(unittest.TestCase):
    def test_conta_so_escolas_ativas(self):
        paralisada = linha("2", TP_SITUACAO_FUNCIONAMENTO="2", QT_MAT_BAS="", IN_INTERNET="")
        escolas = c.escolas_ativas([linha(IN_INTERNET="1"), paralisada], 2024)
        r = c.resumir(escolas, 2024)
        self.assertEqual((r["escolas"], r["matriculas"], r["com_internet"]), (1, 100, 1))

    def test_codigo_repetido_falha(self):
        with self.assertRaises(c.ErroDados):
            c.escolas_ativas([linha(), linha()], 2024)


class Saida(unittest.TestCase):
    def setUp(self):
        self.escolas = json.loads((c.DESTINO / "escolas.json").read_text("utf-8"))
        self.serie = json.loads((c.DESTINO / "escolas-serie.json").read_text("utf-8"))

    def test_json_publicado_e_valido(self):
        c.validar_saida(self.escolas, self.serie)

    def assert_recusa(self, alterar):
        e, s = copy.deepcopy(self.escolas), copy.deepcopy(self.serie)
        alterar(e, s)
        with self.assertRaises(c.ErroDados):
            c.validar_saida(e, s)

    def test_recusa_saida_adulterada(self):
        self.assert_recusa(lambda e, s: s["dados"].pop(5))
        self.assert_recusa(lambda e, s: e["dados"].pop())
        self.assert_recusa(lambda e, s: e["dados"][0].update(telefone="1"))
        self.assert_recusa(lambda e, s: e["meta"].pop("url"))
        self.assert_recusa(lambda e, s: s["dados"][3].update(matriculas=5000))

    def test_falha_na_coleta_nao_toca_nos_arquivos(self):
        with tempfile.TemporaryDirectory() as pasta:
            destino = Path(pasta)
            (destino / "escolas.json").write_text("antigo")

            def quebra(*_):
                raise c.ErroDados("fora do ar")
            with self.assertRaises(c.ErroDados):
                c.coletar(destino, listar=quebra)
            self.assertEqual((destino / "escolas.json").read_text(), "antigo")


class Pagina(unittest.TestCase):
    def test_acha_links_inclusive_o_de_2025(self):
        base = "https://download.inep.gov.br/dados_abertos/microdados_censo_escolar_"
        html = "".join(f'<a href="{base}{a}{"_" if a == 2025 else ""}.zip">' for a in range(2005, 2026))
        links = c.extrair_links(html)
        self.assertEqual(list(links), list(range(2007, 2026)))
        self.assertTrue(links[2025].endswith("2025_.zip"))

    def test_ano_faltando_falha(self):
        with self.assertRaises(c.ErroDados):
            c.extrair_links("<html></html>")


class Historico(unittest.TestCase):
    def test_sinais_entendem_pergunta_negada_ausente_e_banheiro_antigo(self):
        l = {"IN_INTERNET": "0", "IN_AGUA_INEXISTENTE": "0", "IN_ENERGIA_INEXISTENTE": "1", "IN_BANHEIRO_DENTRO_PREDIO": "0", "IN_BANHEIRO_FORA_PREDIO": "1", "IN_BIBLIOTECA": ""}
        self.assertEqual(c.sinais(l), "010-1---")

    def test_registro_de_coletas_guarda_doze(self):
        import tempfile
        with tempfile.TemporaryDirectory() as pasta:
            for i in range(14):
                c.registrar_coleta("x", i + .4, i != 13, Path(pasta))
            partes = c.ler_json(Path(pasta) / "coletas.json")["partes"]["x"]
        self.assertEqual((len(partes), partes[0][1], partes[-1][1:]), (12, 2, [13, False]))

if __name__ == "__main__":
    unittest.main()
