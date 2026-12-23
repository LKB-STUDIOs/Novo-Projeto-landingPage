"""Servidor local do Minerador de Outliers. Rode: python app.py"""
import json
import sys
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from analise import analisar, ler_colagem
from coleta import ErroColeta, coletar

PORTA = 8790
SITE = Path(__file__).with_name("src")
TIPOS = {".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".woff2": "font/woff2"}
# Lista fechada do que pode ser servido: o caminho pedido nunca vira caminho de arquivo.
ARQUIVOS = {"/" + a.relative_to(SITE).as_posix(): a for a in SITE.rglob("*") if a.suffix in TIPOS}
ARQUIVOS["/"] = SITE / "index.html"
# As capas dos vídeos vêm dos servidores das plataformas; todo o resto é local.
CSP = ("default-src 'self'; img-src 'self' https: data:; object-src 'none'; "
       "base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
HOSTS = {f"127.0.0.1:{PORTA}", f"localhost:{PORTA}"}


def minerar(pedido):
    multiplicador = float(pedido.get("multiplicador") or 5)
    if not multiplicador > 0:
        raise ErroColeta("O multiplicador precisa ser maior que zero.")

    if pedido.get("colagem") is not None:
        videos, ignoradas = ler_colagem(pedido["colagem"])
        if not videos:
            raise ErroColeta("Nenhuma linha com visualizações foi reconhecida.")
        canal = "Dados colados"
        avisos = [f"Linhas ignoradas: {', '.join(map(str, ignoradas))}."] if ignoradas else []
    else:
        limite = min(max(int(pedido.get("limite") or 100), 1), 1000)
        canal, videos, avisos = coletar(pedido.get("canal", ""), pedido.get("plataforma"), limite)

    return {"canal": canal, "avisos": avisos, **analisar(videos, multiplicador)}


class Manipulador(BaseHTTPRequestHandler):
    def _responder(self, status, corpo, tipo="application/json"):
        self.send_response(status)
        self.send_header("Content-Type", f"{tipo}; charset=utf-8")
        self.send_header("Content-Security-Policy", CSP)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Length", str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)

    def _json(self, status, dados):
        self._responder(status, json.dumps(dados).encode())

    def do_GET(self):
        arquivo = ARQUIVOS.get(self.path)
        if not arquivo or self.headers.get("Host") not in HOSTS:
            return self._json(404, {"erro": "não encontrado"})
        self._responder(200, arquivo.read_bytes(), TIPOS[arquivo.suffix])

    def do_POST(self):
        # Só aceita chamadas da própria página (outro site aberto no navegador não passa).
        if (self.path != "/minerar" or self.headers.get("Host") not in HOSTS
                or self.headers.get("Content-Type") != "application/json"):
            return self._json(404, {"erro": "não encontrado"})
        try:
            tamanho = int(self.headers.get("Content-Length", 0))
            if not 0 < tamanho <= 2_000_000:
                raise ErroColeta("Pedido vazio ou grande demais.")
            self._json(200, minerar(json.loads(self.rfile.read(tamanho))))
        except (ErroColeta, ValueError) as e:
            self._json(400, {"erro": str(e)})
        except Exception as e:
            print(f"Erro inesperado: {e!r}", file=sys.stderr)
            self._json(500, {"erro": f"Erro inesperado: {e}"})


if __name__ == "__main__":
    endereco = f"http://127.0.0.1:{PORTA}"
    servidor = ThreadingHTTPServer(("127.0.0.1", PORTA), Manipulador)
    print(f"Ápice Outliers em {endereco}  (Ctrl+C para sair)")
    if "--sem-navegador" not in sys.argv:
        webbrowser.open(endereco)
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        pass
