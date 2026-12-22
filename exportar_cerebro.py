"""Gera web/cerebro/: o conectoma compacto que o site usa para simular o cérebro no navegador.

uso: python exportar_cerebro.py PASTA_DOS_DADOS   (rode o jogo uma vez antes: ele cria PASTA/rapido)
"""
import gzip
import json
import os
import sys

import numpy as np
import pandas as pd

from motor_ids import ACUCAR, MN9

dados, aqui = sys.argv[1], os.path.dirname(os.path.abspath(__file__))
saida = os.path.join(aqui, "web", "cerebro")
os.makedirs(saida, exist_ok=True)

ini = np.load(dados + "/rapido/ini.npy").astype(np.uint32)
dest = np.load(dados + "/rapido/destino.npy").astype(np.int32)
w = np.rint(np.load(dados + "/rapido/peso64.npy") / 0.275)  # número de sinapses, com sinal
assert np.abs(w).max() < 32768
ordem = np.lexsort((dest, np.repeat(np.arange(len(ini) - 1), np.diff(ini))))
dest, w = dest[ordem], w[ordem].astype(np.int16)
# destinos guardados como diferenças dentro de cada neurônio: comprime muito melhor
d = np.diff(dest, prepend=0).astype(np.int32)
comeco = ini[:-1][np.diff(ini) > 0]
d[comeco] = dest[comeco]


def gravar(nome, conteudo):
    with open(os.path.join(saida, nome + ".gz"), "wb") as f:
        f.write(gzip.compress(conteudo, 9, mtime=0))


gravar("ini.bin", ini.tobytes())
gravar("dest.bin", d.tobytes())
gravar("peso.bin", w.tobytes())

with open(os.path.join(aqui, "meta.json"), encoding="utf-8") as f:
    meta = json.load(f)
nomes = {}
for campo in ("cell_type", "super_class", "cell_class", "top_nt", "flow", "side"):
    lista = sorted({str(x or "") for x in meta[campo]})
    n = {x: k for k, x in enumerate(lista)}
    nomes[campo] = {"valores": lista, "de": [n[str(x or "")] for x in meta[campo]]}
gravar("nomes.json", json.dumps(nomes, separators=(",", ":")).encode())

ids = list(pd.read_csv(dados + "/Completeness_783.csv", index_col=0).index)
ix = {f: i for i, f in enumerate(ids)}
with open(os.path.join(saida, "info.json"), "w") as f:
    json.dump({"n": len(ids), "mn9": ix[MN9], "acucar": [ix[i] for i in ACUCAR if i in ix]}, f)
for nome in sorted(os.listdir(saida)):
    print(nome, round(os.path.getsize(os.path.join(saida, nome)) / 1e6, 1), "MB")
