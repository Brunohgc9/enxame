"""Gera web/neuronios.bin: posição 3D real e tipo de cada neurônio, na ordem usada pelo motor.

uso: python preparar_posicoes.py anotacoes.tsv PASTA_DO_Drosophila_brain_model
Formato: N posições int16 (x, y, z) seguidas de N bytes com o tipo.
"""
import json
import os
import sys

import numpy as np
import pandas as pd

from motor_ids import ACUCAR, MN9

anot = pd.read_csv(sys.argv[1], sep="\t", low_memory=False,
                   usecols=["root_id", "pos_x", "pos_y", "pos_z", "soma_x", "soma_y", "soma_z", "super_class", "cell_type", "cell_class", "top_nt", "flow", "side"])
anot = anot.drop_duplicates("root_id").set_index("root_id")
ids = pd.read_csv(os.path.join(sys.argv[2], "Completeness_783.csv"), index_col=0).index
a = anot.reindex(ids)
# corpo celular quando existe; senão, um ponto do neurônio. Voxel do FlyWire: 4 x 4 x 40 nm
p = np.stack([a[f"soma_{e}"].fillna(a[f"pos_{e}"]).to_numpy(float) * k
              for e, k in (("x", 4), ("y", 4), ("z", 40))], axis=1)
achado = ~np.isnan(p).any(axis=1)
centro = (p[achado].min(0) + p[achado].max(0)) / 2
p = np.where(achado[:, None], p - centro, 0)
escala = 32000 / np.abs(p).max()
xyz = np.round(p * escala * [1, -1, -1]).astype("<i2")  # y para cima, frente para a câmera

tipo = np.zeros(len(ids), np.uint8)
tipo[(a["super_class"] == "optic").to_numpy()] = 1
tipo[ids.isin(ACUCAR)] = 2
tipo[ids == MN9] = 3
destino = os.path.join(os.path.dirname(os.path.abspath(__file__)), "web", "neuronios.bin")
with open(destino, "wb") as f:
    f.write(xyz.tobytes())
    f.write(tipo.tobytes())
print(len(ids), "neurônios;", int(achado.sum()), "com posição;", int((tipo == 2).sum()), "de açúcar;",
      int((tipo == 3).sum()), "MN9")
meta = {c: a[c].fillna("").astype(str).tolist() for c in ("cell_type", "super_class", "cell_class", "top_nt", "flow", "side")}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "meta.json"), "w", encoding="utf-8") as f:
    json.dump(meta, f)
