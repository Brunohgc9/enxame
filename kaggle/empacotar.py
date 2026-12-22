"""Gera kaggle/enxame_tudo.zip (o Dataset que o ligar_tudo.py usa):  python kaggle/empacotar.py"""
import os
import zipfile

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
destino = os.path.join(AQUI, "enxame_tudo.zip")

with zipfile.ZipFile(destino, "w", zipfile.ZIP_DEFLATED) as z:
    for pasta, dirs, arquivos in os.walk(RAIZ):
        # sem os dados baixados e sem o cérebro do site, que o Kaggle não usa
        dirs[:] = [d for d in dirs if d not in ("kaggle", "__pycache__", ".git", "repo", "cerebro")]
        for nome in arquivos:
            if not nome.endswith((".bat", ".sh", ".log", ".zip", ".pyc")):
                caminho = os.path.join(pasta, nome)
                z.write(caminho, "enxame/" + os.path.relpath(caminho, RAIZ).replace(os.sep, "/"))
print("pronto:", destino)
