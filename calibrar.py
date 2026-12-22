"""Mede o cérebro em cada força de batalha e grava web/amostras.js (usado no modo rápido)."""
import itertools
import json
import os
import sys

from motor import Cerebro, HZ_ATAQUE, HZ_DEFESA

N = 14
c = Cerebro(sys.argv[1])
c.rodar(100)
medidas = {}
for hz in sorted({*HZ_ATAQUE.values(), *HZ_DEFESA.values()}):
    medidas[hz] = [c.mn9_disparos(c.rodar(hz)[1]) for _ in range(N)]
    print(hz, "Hz", medidas[hz], flush=True)

amostras = {"ataque": {k: medidas[h] for k, h in HZ_ATAQUE.items()},
            "defesa": {k: medidas[h] for k, h in HZ_DEFESA.items()}}
destino = os.path.join(os.path.dirname(os.path.abspath(__file__)), "web", "amostras.js")
with open(destino, "w", encoding="utf-8") as a:
    a.write("// disparos do MN9 medidos por calibrar.py\nconst AMOSTRAS = " + json.dumps(amostras) + ";\n")

for a, d in itertools.product(HZ_ATAQUE, HZ_DEFESA):
    pares = list(itertools.product(medidas[HZ_ATAQUE[a]], medidas[HZ_DEFESA[d]]))
    print(f"{a} contra {d}: ataque vence {100 * sum(x > y for x, y in pares) / len(pares):.0f}%")
