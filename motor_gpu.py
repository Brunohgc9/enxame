"""O mesmo cérebro do motor.py, simulado na placa de vídeo (PyTorch): muitas moscas de uma vez.

Mesmas equações do model.py de philshiu/Drosophila_brain_model e a mesma ordem de cada passo do
Brian2 (estado, limiar, sinapses, reinício). Cada mosca é uma linha do lote e os pesos são
compartilhados. As análises (caminho, grafo, aprendizado) são herdadas do motor.py.
"""
import math
import os

import numpy as np
import pandas as pd

from motor import APRENDE, GAS, Cerebro  # noqa: F401
from motor_c import CerebroC
from motor_ids import ACUCAR, MN9

DT = 0.1                                  # ms
V0, VRST, VTH = -52.0, -52.0, -45.0       # mV
T_MEMBRANA, T_SINAPSE = 20.0, 5.0         # ms
REFRATARIO, ATRASO = 22, 18               # passos (2,2 ms e 1,8 ms)
W_SINAPSE = 0.275                         # mV por sinapse
CHUTE = W_SINAPSE * 250                   # mV que cada estímulo de "açúcar" soma
LOTE = 64                                 # moscas simuladas juntas em cada placa


class CerebroGPU(Cerebro):
    _candidatas = CerebroC._candidatas  # conexões na mesma ordem do motor em C

    def __init__(self, dados, dispositivo="cuda:0"):
        import torch
        self.torch, self.d = torch, torch.device(dispositivo)
        self.ids = list(pd.read_csv(os.path.join(dados, "Completeness_783.csv"), index_col=0).index)
        indice = {f: i for i, f in enumerate(self.ids)}
        n = len(self.ids)
        con = pd.read_parquet(os.path.join(dados, "Connectivity_783.parquet"),
                              columns=["Presynaptic_Index", "Postsynaptic_Index", "Excitatory x Connectivity"])
        self.origem = con["Presynaptic_Index"].to_numpy(np.int32)
        self.destino = con["Postsynaptic_Index"].to_numpy(np.int32)
        self.pesos = con["Excitatory x Connectivity"].to_numpy(np.float64) * W_SINAPSE / 1000  # volts
        del con
        # agrupadas por neurônio de origem, na MESMA ordem do motor em C: a memória das colônias
        # (quem premia são os trabalhadores da CPU) guarda posições nesta lista
        ordem = np.argsort(self.origem, kind="stable")
        self.origem, self.destino, self.pesos = self.origem[ordem], self.destino[ordem], self.pesos[ordem]

        acucar = np.array([indice[i] for i in ACUCAR if i in indice])
        sorteados = np.random.default_rng(1).choice(np.setdiff1d(np.arange(n), acucar), len(acucar), replace=False)
        self.mn9, self.acucar = indice[MN9], set(acucar.tolist())
        soma = np.bincount(self.origem, weights=np.sign(self.pesos), minlength=n)
        self.sinal = np.where(soma >= 0, 1, -1)
        self.esquecer()

        # quem disparou só percorre as próprias saídas
        ptr = np.zeros(n + 1, np.int64)
        ptr[1:] = np.cumsum(np.bincount(self.origem, minlength=n))
        self.ini = ptr
        para = lambda a: torch.from_numpy(a).to(self.d)
        self.ptr = para(ptr)
        self.alvo = para(self.destino.astype(np.int64))
        self.base = para((self.pesos * 1000).astype(np.float32))  # mV
        # linhas: 0 original, 1..4 o que cada colônia aprendeu, 5 embaralhado (controle)
        self.W = self.base.repeat(6, 1)
        self.aprendido = {c: None for c in range(4)}
        rfc = torch.full((n,), REFRATARIO, dtype=torch.int32, device=self.d)
        rfc[para(acucar)] = 0
        self.rfc = rfc
        self.entradas = [para(acucar), para(sorteados)]
        self.gerador = torch.Generator(device=self.d)
        self.gerador.seed()

    def _linha(self, modo, colonia):
        if modo == "embaralhado":
            torch = self.torch
            self.W[5] = self.base[torch.randperm(len(self.base), device=self.d, generator=self.gerador)]
            return 5
        if colonia is None or not len(self.memoria[colonia][0]):
            return 0
        aprendidas, fator = self.memoria[colonia]
        if self.aprendido[colonia] is not self.memoria[colonia]:
            torch = self.torch
            pos = torch.from_numpy(np.asarray(aprendidas, np.int64)).to(self.d)
            self.W[1 + colonia] = self.base
            self.W[1 + colonia][pos] = self.base[pos] * torch.from_numpy(np.asarray(fator, np.float32)).to(self.d)
            self.aprendido[colonia] = self.memoria[colonia]
        return 1 + colonia

    def rodar_lote(self, moscas, duracao=200, passo=25):
        """moscas: lista de (hz, modo, colonia). Gera, a cada `passo` ms, (ms simulados, [(t, i) por mosca])."""
        torch = self.torch
        with torch.inference_mode():
            B, N, d = len(moscas), len(self.ids), self.d
            linha = torch.tensor([self._linha(m, c) for _, m, c in moscas], device=d)
            # modos por mosca: gás, mutações da linhagem ("genes:ganho:limiar") e neurônios calados
            ganhos, limiares = [], []
            calado = torch.zeros((B, N), dtype=torch.bool, device=d)
            for b, (_, m, _) in enumerate(moscas):
                ganho, mais = GAS if m == "gas" else 1.0, 0.0
                if m.startswith("genes:"):
                    ganho, mais = map(float, m.split(":")[1:])
                if m.startswith("calar:"):
                    calado[b, torch.tensor([int(x) for x in m[6:].split(",")], device=d)] = True
                ganhos.append(ganho)
                limiares.append([VTH + mais])
            fator = torch.tensor(ganhos, dtype=torch.float32, device=d)
            vth = torch.tensor(limiares, dtype=torch.float32, device=d)
            ha_calados = bool(calado.any())
            alvos = torch.stack([self.entradas[1 if m == "aleatorio" else 0] for _, m, _ in moscas])
            chance = torch.tensor([[hz * DT / 1000] for hz, _, _ in moscas], device=d)
            v = torch.full((B, N), V0, device=d)
            g = torch.zeros((B, N), device=d)
            livre_em = torch.zeros((B, N), dtype=torch.int32, device=d)
            am, ag = math.exp(-DT / T_MEMBRANA), math.exp(-DT / T_SINAPSE)
            cg = T_SINAPSE / (T_MEMBRANA - T_SINAPSE) * (am - ag)
            fila = [None] * ATRASO
            passos, por_pedaco = round(duracao / DT), round(passo / DT)
            guardados, quando = [], []
            for s in range(passos):
                livre = livre_em <= s
                v = torch.where(livre, V0 + (v - V0) * am + g * cg, v)
                g = torch.where(livre, g * ag, g)
                disparou = livre & (v > vth)
                aberto = livre & ~disparou  # quem descansa ignora o que chega, como no Brian2
                sorte = (torch.rand(alvos.shape, device=d, generator=self.gerador) < chance) & aberto.gather(1, alvos)
                v.scatter_add_(1, alvos, sorte.float() * CHUTE)
                chegando = fila[s % ATRASO]
                if ha_calados and chegando is not None:
                    chegando = chegando[~calado.view(-1)[chegando]]
                if chegando is not None and chegando.numel():
                    mosca, neuronio = chegando // N, chegando % N
                    ini = self.ptr[neuronio]
                    quantas = self.ptr[neuronio + 1] - ini
                    total = int(quantas.sum())
                    if total:
                        dono = torch.repeat_interleave(mosca, quantas, output_size=total)
                        saltos = torch.repeat_interleave(ini - (torch.cumsum(quantas, 0) - quantas), quantas, output_size=total)
                        k = saltos + torch.arange(total, device=d)
                        onde = dono * N + self.alvo[k]
                        g.view(-1).index_add_(0, onde, self.W[linha[dono], k] * fator[dono] * aberto.view(-1)[onde])
                v = torch.where(disparou, VRST, v)
                g = torch.where(disparou, 0.0, g)
                livre_em = torch.where(disparou, s + self.rfc, livre_em)
                quais = disparou.view(-1).nonzero().squeeze(1)
                fila[s % ATRASO] = quais
                guardados.append(quais)
                quando.append(quais.numel())
                if (s + 1) % por_pedaco == 0 or s + 1 == passos:
                    tudo = torch.cat(guardados).cpu().numpy()
                    t = np.repeat(np.arange(s + 1 - len(quando), s + 1) * DT, quando)
                    mosca = tudo // N
                    yield (s + 1) * DT, [(t[mosca == b], tudo[mosca == b] % N) for b in range(B)]
                    guardados, quando = [], []
