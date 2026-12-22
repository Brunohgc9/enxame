"""Liga o Enxame em qualquer computador:  python iniciar.py

Com as bibliotecas e um compilador C, sobe o servidor com o cérebro em C (e sala para amigos).
Se faltar alguma coisa, abre o jogo com o cérebro rodando dentro do próprio navegador.

  --amigos      aceita amigos da mesma rede Wi-Fi
  --navegador   força o cérebro no navegador (só precisa de Python)
  --porta N     padrão 8765
"""
import argparse
import os
import subprocess
import sys
import threading
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

AQUI = os.path.dirname(os.path.abspath(__file__))
DADOS = os.environ.get("ENXAME_DADOS") or os.path.join(AQUI, "repo")
ARQUIVOS = ("Completeness_783.csv", "Connectivity_783.parquet")


def preparar():
    """Deixa o motor em C pronto. Devolve None, ou o motivo de não dar."""
    try:
        import numpy, pandas, pyarrow  # noqa: F401
    except ImportError as e:
        return f"falta a biblioteca {e.name}: rode  pip install -r requirements.txt"
    try:
        import motor_c
        motor_c.compilar()
    except Exception as e:
        return f"não consegui compilar o motor em C ({e})"
    if not all(os.path.exists(os.path.join(DADOS, a)) for a in ARQUIVOS):
        print("baixando os dados do cérebro (uma vez só)...", flush=True)
        try:
            subprocess.run(["git", "clone", "--depth", "1", "https://github.com/philshiu/Drosophila_brain_model", DADOS], check=True)
        except (OSError, subprocess.CalledProcessError):
            return "não consegui baixar os dados (o git está instalado e há internet?)"
        if not all(os.path.exists(os.path.join(DADOS, a)) for a in ARQUIVOS):
            return f"os dados não vieram completos em {DADOS}"
    return None


class SemCache(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript"}

    def log_message(self, *args):
        pass


def main():
    p = argparse.ArgumentParser(description="Liga o Enxame.")
    p.add_argument("--amigos", action="store_true")
    p.add_argument("--navegador", action="store_true")
    p.add_argument("--porta", type=int, default=8765)
    a = p.parse_args()
    motivo = "pedido com --navegador" if a.navegador else preparar()
    if motivo is None:
        ambiente = dict(os.environ, ENXAME_PORTA=str(a.porta))
        if a.amigos:
            ambiente["ENXAME_REDE"] = "1"
        threading.Timer(3, webbrowser.open, [f"http://127.0.0.1:{a.porta}"]).start()
        sys.exit(subprocess.call([sys.executable, "-B", os.path.join(AQUI, "servidor.py"), DADOS], env=ambiente))
    print(f"Cérebro no navegador: {motivo}.", flush=True)
    if a.amigos:
        print("A sala com amigos precisa do servidor; neste modo ela não existe.", flush=True)
    servidor = ThreadingHTTPServer(("127.0.0.1", a.porta), partial(SemCache, directory=os.path.join(AQUI, "web")))
    endereco = f"http://127.0.0.1:{a.porta}/?site"
    print(f"jogo em {endereco}  (Ctrl+C para sair)", flush=True)
    threading.Timer(1, webbrowser.open, [endereco]).start()
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    sys.path.insert(0, AQUI)
    main()
