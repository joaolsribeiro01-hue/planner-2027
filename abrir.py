"""Abre o Planner 2027 neste computador. Só este PC consegue acessar (127.0.0.1)."""
import functools
import http.server
import pathlib
import sys
import webbrowser

PORT = 2727  # não mude: os dados do navegador ficam presos a este endereço
URL = f"http://localhost:{PORT}/"
APP = pathlib.Path(__file__).resolve().parent / "app"


class Handler(http.server.SimpleHTTPRequestHandler):
    # o Windows às vezes registra .js com o tipo errado, e aí o modo offline não liga
    extensions_map = {
        ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8", ".png": "image/png",
        ".webmanifest": "application/manifest+json", "": "application/octet-stream",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, *args):
        pass


class Server(http.server.ThreadingHTTPServer):
    allow_reuse_address = False  # no Windows, evita duas cópias na mesma porta


if __name__ == "__main__":
    quiet = "--sem-navegador" in sys.argv
    try:
        server = Server(("127.0.0.1", PORT), functools.partial(Handler, directory=str(APP)))
    except OSError:
        server = None  # já está aberto
    if not quiet:
        webbrowser.open(URL)
    if server:
        print(f"Planner 2027 aberto em {URL}\nPode minimizar esta janela. Fechar encerra o endereço local.")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
