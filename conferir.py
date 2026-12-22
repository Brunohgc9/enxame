"""Confere o motor em C contra o Brian2: mesmos estímulos, disparo por disparo.
uso: python conferir.py PASTA_DOS_DADOS"""
import os, sys
import numpy as np
from brian2 import Network, SpikeGeneratorGroup, SpikeMonitor, Synapses, ms, prefs
prefs.codegen.target = "numpy"
from motor_c import CerebroC, CHUTE

dados = sys.argv[1]
sys.path.append(dados)
import model
from brian2 import mV

c = CerebroC(dados)
p = dict(model.default_params)
for semente, hz in ((1, 90), (2, 150)):
    entra = c.entradas[0]
    forcados = (np.random.default_rng(semente).random((2000, len(entra))) < hz * 0.0001).astype(np.uint8)
    t, i = c.rodar(hz, forcados=forcados)
    nosso = set(zip(np.round(t / 0.1).astype(int).tolist(), i.tolist()))
    neu, syn, mon = model.create_model(os.path.join(dados, "Completeness_783.csv"),
                                       os.path.join(dados, "Connectivity_783.parquet"), p)
    neu.rfc[entra] = 0 * ms
    passo, quem = np.nonzero(forcados)
    gerador = SpikeGeneratorGroup(len(entra), quem, passo * 0.1 * ms)
    liga = Synapses(gerador, neu, on_pre="v += chute", namespace={"chute": CHUTE * mV})
    liga.connect(i=np.arange(len(entra)), j=entra)
    Network(neu, syn, mon, gerador, liga).run(200 * ms)
    ref = set(zip(np.round(mon.t / ms / 0.1).astype(int).tolist(), np.array(mon.i).tolist()))
    iguais = len(nosso & ref)
    print(f"{hz} Hz: Brian2 {len(ref)} disparos, C {len(nosso)}, idênticos {iguais} "
          f"({100 * iguais / max(len(ref), len(nosso), 1):.2f}%)  MN9: {sum(n == c.mn9 for _, n in ref)} x {sum(n == c.mn9 for _, n in nosso)}")
