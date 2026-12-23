import unittest

from analise import analisar, ler_colagem, ler_numero
from coleta import ErroColeta, identificar


def videos(views, formato="Vídeos"):
    return [{"titulo": str(i), "views": v, "formato": formato} for i, v in enumerate(views)]


class TesteAnalise(unittest.TestCase):
    def test_limite_de_5x_e_inclusivo(self):
        r = analisar(videos([100, 100, 100, 499, 500]))
        self.assertEqual([v["views"] for v in r["outliers"]], [500])
        self.assertEqual(r["outliers"][0]["vezes"], 5)

    def test_formatos_tem_medianas_separadas(self):
        r = analisar(videos([10, 10, 60]) + videos([1000, 1000, 1000], "Shorts"))
        self.assertEqual([v["views"] for v in r["outliers"]], [60])

    def test_ignora_sem_views_e_mediana_zero(self):
        r = analisar(videos([0, 0, 0, 50, None]))
        self.assertEqual(r["outliers"], [])
        self.assertEqual(r["resumo"][0]["analisados"], 4)

    def test_numeros(self):
        casos = {"12.345": 12345, "1,234,567": 1234567, "1,2 mi": 1200000,
                 "3.4M": 3400000, "850 mil": 850000, "15k": 15000}
        for texto, esperado in casos.items():
            self.assertEqual(ler_numero(texto), esperado, texto)

    def test_colagem(self):
        lidos, ignoradas = ler_colagem("https://x.com/a  12,5 mil\nsem numero\nMeu reel;900\n\n700")
        self.assertEqual([v["views"] for v in lidos], [12500, 900, 700])
        self.assertEqual(lidos[0]["url"], "https://x.com/a")
        self.assertEqual(ignoradas, [2])


class TesteLinks(unittest.TestCase):
    def test_reconhece_plataformas(self):
        self.assertEqual(identificar("youtube.com/@abc/shorts"), ("youtube", "https://www.youtube.com/@abc"))
        self.assertEqual(identificar("@abc", "tiktok"), ("tiktok", "https://www.tiktok.com/@abc"))
        self.assertEqual(identificar("https://www.instagram.com/abc/reels/")[0], "instagram")

    def test_recusa_outros_sites_e_links_de_video(self):
        for ruim in ("https://exemplo.com/@abc", "https://youtube.com/watch?v=1", "file:///c:/x"):
            with self.assertRaises(ErroColeta):
                identificar(ruim)


if __name__ == "__main__":
    unittest.main()
