"""Uma rede do cérebro da mosca (FlyWire 783), montada uma vez e reaproveitada em cada batalha."""
import os
import sys

import numpy as np
import pandas as pd
try:  # o Brian2 só é preciso para o motor alternativo; o motor em C (motor_c.py) roda sem ele
    from brian2 import Hz, Network, PoissonGroup, SpikeMonitor, Synapses, ms, mV, second
    TEM_BRIAN = True
except ImportError:
    TEM_BRIAN = False

from motor_ids import ACUCAR, MN9

HZ_ATAQUE = {1: 60, 2: 70, 3: 90}  # força do estímulo por moscas em batalha
HZ_MOSCA = 60  # estímulo de UMA mosca (igual ao 1 contra 1 já medido)
HZ_DEFESA = {1: 60, 2: 85}
MODOS = ("normal", "embaralhado", "aleatorio")
# Aprendizado (regra do jogo, não é biologia): a mosca premiada reforça as conexões
# excitatórias entre neurônios que dispararam, um em seguida do outro.
APRENDE = 0.05  # quanto a conexão cresce por prêmio (5% do peso original)
TETO = 1.5      # máximo: 1,5 vez o peso original
GAS = 0.95      # intoxicada: cada sinapse vale 95% (regra do jogo)


class Cerebro:
    def __init__(self, dados):
        if not TEM_BRIAN:
            raise RuntimeError("sem compilador C e sem Brian2: instale um compilador ou rode `pip install brian2 cython`")
        sys.path.append(dados)
        import model  # model.py do repositório philshiu/Drosophila_brain_model

        comp = os.path.join(dados, "Completeness_783.csv")
        con = os.path.join(dados, "Connectivity_783.parquet")
        self.ids = list(pd.read_csv(comp, index_col=0).index)
        indice = {f: i for i, f in enumerate(self.ids)}
        p = dict(model.default_params)
        self.v0 = p["v_0"]
        self.v_th = p["v_th"]

        self.neu, self.syn, _ = model.create_model(comp, con, p)
        acucar = np.array([indice[i] for i in ACUCAR if i in indice])
        self.neu.rfc[acucar] = 0 * ms
        # controle: o mesmo número de neurônios, sorteados, para comparar com os do açúcar
        sorteados = np.random.default_rng(1).choice(
            np.setdiff1d(np.arange(len(self.ids)), acucar), len(acucar), replace=False)
        ns = {"peso": p["w_syn"] * p["f_poi"]}
        self.fontes, entradas = [], []
        for alvos in (acucar, sorteados):
            fonte = PoissonGroup(len(alvos), rates=0 * Hz)
            entrada = Synapses(fonte, self.neu, on_pre="v += peso", namespace=ns)
            entrada.connect(i=np.arange(len(alvos)), j=alvos)
            self.fontes.append(fonte)
            entradas.append(entrada)
        self.disparos = SpikeMonitor(self.neu)
        self.rede = Network(self.neu, self.syn, self.disparos, *self.fontes, *entradas)

        self.mn9 = indice[MN9]
        self.acucar = set(acucar.tolist())
        self.pesos = np.array(self.syn.w[:])  # em volts
        self.origem = np.array(self.syn.i[:], dtype=np.int32)
        self.destino = np.array(self.syn.j[:], dtype=np.int32)
        # sinal de cada neurônio no modelo: +1 se suas conexões excitam, -1 se inibem
        soma = np.bincount(self.origem, weights=np.sign(self.pesos), minlength=len(self.ids))
        self.sinal = np.where(soma >= 0, 1, -1)
        self.esquecer()

    def esquecer(self):
        vazio = (np.zeros(0, np.int64), np.zeros(0, np.float32))
        self.memoria = {c: vazio for c in range(4)}  # 3 jogadores + os rebeldes
        self.premios = {c: 0 for c in range(4)}

    def _candidatas(self, i):
        """Conexões a examinar para esta rodada (o motor em C olha só as de quem disparou)."""
        return np.arange(len(self.pesos))

    def _caminho(self, t, i):
        """Conexões excitatórias usadas: origem disparou antes do destino."""
        primeiro = np.full(len(self.ids), np.inf)
        np.minimum.at(primeiro, i, t)
        k = self._candidatas(i)
        origem, destino = self.origem[k], self.destino[k]
        usadas = k[(primeiro[origem] < primeiro[destino]) & np.isfinite(primeiro[destino]) & (self.pesos[k] > 0)]
        return usadas, primeiro

    def premiar(self, colonia, t, i):
        usadas, _ = self._caminho(t, i)
        antigas, fator = self.memoria[colonia]
        todas = np.union1d(antigas, usadas)
        novo = np.ones(len(todas), np.float32)
        novo[np.searchsorted(todas, antigas)] = fator
        novo[np.searchsorted(todas, usadas)] += APRENDE
        self.memoria[colonia] = (todas, np.minimum(novo, TETO))
        self.premios[colonia] += 1

    def arestas(self, t, i, colonia=None, quantas=350):
        """As conexões mais fortes por onde o sinal passou: (origem, destino, reforçada)."""
        usadas, _ = self._caminho(t, i)
        forte = usadas[np.argsort(self.pesos[usadas])[::-1][:quantas]]
        reforcadas = set() if colonia is None else set(np.intersect1d(forte, self.memoria[colonia][0]).tolist())
        return [(int(self.origem[k]), int(self.destino[k]), int(k in reforcadas)) for k in forte]

    def grafo(self, t, i, colonia=None, maximo=60):
        """Um recorte legível do caminho até o MN9: neurônios e conexões que de fato dispararam."""
        _, primeiro = self._caminho(t, i)
        contagem = np.bincount(i, minlength=len(self.ids))
        # todas as conexões excitatórias entre neurônios que dispararam nesta rodada
        k = self._candidatas(i)
        usadas = k[(contagem[self.origem[k]] > 0) & (contagem[self.destino[k]] > 0) & (self.pesos[k] > 0)]
        chegou = np.isfinite(primeiro[self.mn9])
        nivel, arestas = {self.mn9: 0} if chegou else {}, []
        if chegou:  # anda de trás para frente, do MN9 até o açúcar
            frente = [self.mn9]
            for d in range(1, 6):
                entram = usadas[np.isin(self.destino[usadas], frente)]
                novos = []
                for no in frente:
                    e = entram[self.destino[entram] == no]
                    forca = self.pesos[e] * contagem[self.origem[e]]  # sinapses x quantas vezes falou
                    for k in e[np.argsort(forca)[::-1][:6 if d == 1 else 4]]:
                        a = int(self.origem[k])
                        if a not in nivel:
                            if len(nivel) >= maximo:
                                continue
                            nivel[a] = d
                            if a not in self.acucar:
                                novos.append(a)
                        arestas.append(int(k))
                frente = novos
                if not frente:
                    break
        reforcadas = set() if colonia is None else set(self.memoria[colonia][0].tolist())
        nos = [{"id": n, "nivel": d, "t": round(float(primeiro[n]), 1), "n": int(contagem[n]),
                "tipo": 3 if n == self.mn9 else 2 if n in self.acucar else 0} for n, d in nivel.items()]
        unidade = getattr(self, "unidade", 0.000275)  # peso de uma sinapse (volts; no motor em C, mV)
        # o lado do "não": quem freia e disparou, e quanto empurrou contra o caminho mostrado
        falou = contagem > 0
        contra = k[(self.pesos[k] < 0) & falou[self.origem[k]] & np.isin(self.destino[k], list(nivel))]
        forca = np.bincount(self.origem[contra], weights=-self.pesos[contra], minlength=len(self.ids))
        resumo = {"excita": int((falou & (self.sinal > 0)).sum()), "freia": int((falou & (self.sinal < 0)).sum()),
                  "freios": [{"id": int(n), "sinapses": int(round(forca[n] / unidade))} for n in np.argsort(forca)[::-1][:3] if forca[n] > 0]}
        return {"resumo": resumo, "nos": nos, "arestas": [[int(self.origem[k]), int(self.destino[k]),
                int(round(self.pesos[k] / unidade)), int(k in reforcadas)] for k in arestas]}

    def conexoes(self, colonia):
        return len(self.memoria[colonia][0])

    def rodar_fluxo(self, hz, modo="normal", colonia=None, duracao=200, passo=25):
        """Igual a rodar(), mas devolve os disparos aos pedaços, à medida que são simulados.

        Cada item é (instantes em ms, neurônios, ms simulados até agora).
        """
        vetor, aprendidas, inicio, n0 = self._preparar(hz, modo, colonia)
        try:
            feito = 0
            while feito < duracao:
                self.rede.run(min(passo, duracao - feito) * ms)
                feito = min(duracao, feito + passo)
                t = (np.array(self.disparos.t[n0:] / second) - inicio) * 1000
                i = np.array(self.disparos.i[n0:])
                n0 += len(i)
                yield t, i, feito
        finally:
            self._restaurar(vetor, modo, aprendidas)

    def rodar(self, hz, modo="normal", colonia=None, duracao=200):
        """Parte do repouso e simula. Devolve (instantes em ms, índices dos neurônios que dispararam).

        modo "embaralhado" troca os pesos entre as conexões; "aleatorio" estimula neurônios sorteados.
        """
        vetor, aprendidas, inicio, n0 = self._preparar(hz, modo, colonia)
        self.rede.run(duracao * ms)
        t = (np.array(self.disparos.t[:] / second)[n0:] - inicio) * 1000
        i = np.array(self.disparos.i[:])[n0:]
        self._restaurar(vetor, modo, aprendidas)
        return t, i

    def _preparar(self, hz, modo, colonia):
        vetor = self.syn.variables["w"].get_value()  # o próprio vetor usado na simulação
        if modo == "embaralhado":
            vetor[:] = np.random.default_rng().permutation(self.pesos)
        aprendidas, fator = self.memoria[colonia] if colonia is not None else (None, None)
        if aprendidas is not None and len(aprendidas):
            vetor[aprendidas] = self.pesos[aprendidas] * fator
        if modo.startswith("genes:"):  # mutações da linhagem (Enxame 2): "genes:ganho:limiar_em_mV"
            ganho, limiar = map(float, modo.split(":")[1:])
            vetor *= ganho
            self.neu.namespace["v_th"] = self.v_th + limiar * mV
        if modo.startswith("calar:"):  # laboratório: zera as saídas destes neurônios
            vetor[np.isin(self.origem, [int(x) for x in modo[6:].split(",")])] = 0
        if modo == "gas":  # arma química (regra do jogo): todas as sinapses ficam mais fracas
            vetor *= GAS
        # um intervalo sem estímulo esvazia os recados atrasados da rodada anterior
        self.fontes[0].rates = self.fontes[1].rates = 0 * Hz
        self.rede.run(5 * ms)
        self.neu.v = self.v0
        self.neu.g = 0 * mV
        n0 = self.disparos.num_spikes
        inicio = float(self.rede.t / second)
        self.fontes[1 if modo == "aleatorio" else 0].rates = hz * Hz
        return vetor, aprendidas, inicio, n0

    def _restaurar(self, vetor, modo, aprendidas):
        if modo.startswith("genes:"):
            self.neu.namespace["v_th"] = self.v_th
        if modo in ("embaralhado", "gas") or modo.startswith(("genes:", "calar:")):
            vetor[:] = self.pesos
        elif aprendidas is not None and len(aprendidas):
            vetor[aprendidas] = self.pesos[aprendidas]

    def mn9_disparos(self, i):
        return int((i == self.mn9).sum())
