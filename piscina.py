"""Vários cérebros em paralelo: cada trabalhador é um processo com a sua própria cópia da rede.

Cada mosca de uma batalha vira um trabalho; quem estiver livre pega o próximo. Com 1 trabalhador
tudo roda em fila (como antes); com 5, uma batalha 3 contra 2 roda as 5 moscas ao mesmo tempo.
Cada trabalhador usa ~3 GB de RAM, por isso o número é escolhido por quem inicia o servidor.
"""
import itertools
import json
import multiprocessing as mp
import os
import queue
import threading
import time
import traceback

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))


class Falso:
    """Cérebro de mentira, só para testar a fila e o fluxo sem gastar RAM (ENXAME_FALSO=1)."""
    mn9 = 7
    sinal = np.ones(100, int)

    def __init__(self, dados):
        self.memoria = {c: (np.zeros(0, np.int64), np.zeros(0, np.float32)) for c in range(4)}

    def rodar(self, hz, modo="normal", colonia=None, duracao=200):
        import time
        time.sleep(duracao / 200 * 1.0)
        r = np.random.default_rng(int(hz * 7 + duracao))
        n = 300
        return np.sort(r.uniform(0, duracao, n)), r.integers(0, 100, n)

    def rodar_fluxo(self, hz, modo="normal", colonia=None, duracao=200, passo=25):
        import time
        t, i = self.rodar(hz, modo, colonia, 0.001)
        r = np.random.default_rng()
        for feito in range(passo, duracao + 1, passo):
            time.sleep(0.15)
            n = 40
            yield np.sort(r.uniform(feito - passo, feito, n)), r.integers(0, 100, n), feito

    def mn9_disparos(self, i):
        return int((i == self.mn9).sum())

    def arestas(self, t, i, colonia=None, quantas=350):
        return []

    def grafo(self, t, i, colonia=None, maximo=60):
        return {"nos": [{"id": 7, "nivel": 0, "t": 1.0, "n": 3, "tipo": 3}], "arestas": []}

    def premiar(self, colonia, t, i):
        self.memoria[colonia] = (np.arange(3), np.ones(3, np.float32))

    def rodar_lote(self, moscas, duracao=200, passo=25):
        for t, i, feito in self.rodar_fluxo(moscas[0][0], duracao=duracao, passo=passo):
            yield feito, [(t, i)] * len(moscas)


def _montar(dados):
    """O motor em C (igual ao Brian2 disparo por disparo, ver conferir.py); se não der, o Brian2."""
    if os.environ.get("ENXAME_MOTOR") != "brian":
        try:
            from motor_c import CerebroC
            return CerebroC(dados)
        except Exception as e:
            print(f"motor em C indisponível ({e}); usando o Brian2", flush=True)
    from motor import Cerebro
    return Cerebro(dados)


def _trabalhador(n, dados, jobs, saida):
    try:
        if os.environ.get("ENXAME_FALSO"):
            cerebro = Falso(dados)
        else:
            cerebro = _montar(dados)
            cerebro.rodar(100)  # a primeira rodada compila o código
        with open(os.path.join(AQUI, "meta.json"), encoding="utf-8") as f:
            meta = json.load(f)
    except Exception:
        traceback.print_exc()
        saida.put(("morreu", n))
        return
    versao = {}
    motor = "c" if type(cerebro).__name__ == "CerebroC" else "brian2"
    saida.put(("pronto", n, motor))

    def com_memoria(job):
        c, ver, dado = job.get("mem") or (None, None, None)
        if c is not None and versao.get(c) != ver:
            cerebro.memoria[c] = dado
            versao[c] = ver

    def grafo(t, i, colonia):
        g = cerebro.grafo(t, i, colonia)
        for no in g["nos"]:
            x = no["id"]
            no.update(nome=meta["cell_type"][x], classe=meta["super_class"][x], subclasse=meta["cell_class"][x],
                      nt=meta["top_nt"][x], fluxo=meta["flow"][x], lado=meta["side"][x], sinal=int(cerebro.sinal[x]))
        for f in g.get("resumo", {}).get("freios", []):
            f["nome"] = meta["cell_type"][f["id"]]
        return g

    while True:
        job = jobs.get()
        if job is None:
            return
        rid = job["rid"]
        try:
            com_memoria(job)
            if job["op"] == "premiar":
                cerebro.premiar(job["colonia"], job["t"], job["i"])
                saida.put(("premiado", rid, cerebro.memoria[job["colonia"]]))
                continue
            hz, modo, colonia, dur = job["hz"], job["modo"], job["colonia"], job["dur"]
            if job["vivo"]:
                ts, iss = [], []
                for bt, bi, agora in cerebro.rodar_fluxo(hz, modo, colonia, dur):
                    ts.append(bt); iss.append(bi)
                    if job["kv"] is not None:
                        saida.put(("pedaco", rid, job["kv"], [round(float(x), 1) for x in bt], [int(x) for x in bi], agora, dur))
                        if motor == "c" and dur == 200:
                            time.sleep(0.03)  # o cálculo é rápido demais para os olhos: mostra aos poucos
                t, i = np.concatenate(ts), np.concatenate(iss)
            else:
                t, i = cerebro.rodar(hz, modo, colonia, dur)
            lado = _ficha(cerebro, meta, grafo, hz, modo, colonia, t, i, job["kv"] is not None)
            saida.put(("feito", rid, job["k"], lado, t, i))
        except Exception as e:
            traceback.print_exc()
            saida.put(("erro", rid, str(e)))


def _ficha(cerebro, meta, grafo, hz, modo, colonia, t, i, visivel):
    """O que a página recebe de uma mosca. Mosca fora da tela só leva o placar."""
    lado = {"hz": hz, "mn9": cerebro.mn9_disparos(i), "mn9t": [], "t": [], "i": [], "arestas": [], "grafo": None}
    if visivel:
        lado.update(mn9t=[round(float(x), 1) for x in t[i == cerebro.mn9]],
                    t=[round(float(x), 1) for x in t], i=[int(x) for x in i])
        if modo != "embaralhado":  # no controle embaralhado os pesos mostrados não valem: sem caminho
            lado.update(arestas=cerebro.arestas(t, i, colonia), grafo=grafo(t, i, colonia))
    return lado


def _trabalhador_gpu(n, dados, jobs, saida):
    """Uma placa de vídeo: recebe as moscas de uma batalha e simula todas de uma vez."""
    try:
        if os.environ.get("ENXAME_FALSO"):
            cerebro, lote = Falso(dados), 64
        else:
            from motor_gpu import LOTE as lote, CerebroGPU
            cerebro = CerebroGPU(dados, f"cuda:{n}")
            for _ in cerebro.rodar_lote([(60, "normal", None)], 5, 5):
                pass
        with open(os.path.join(AQUI, "meta.json"), encoding="utf-8") as f:
            meta = json.load(f)
    except Exception:
        traceback.print_exc()
        saida.put(("morreu", "gpu"))
        return
    versao = {}
    saida.put(("gpu_pronta", n))

    def grafo(t, i, colonia):
        g = cerebro.grafo(t, i, colonia)
        for no in g["nos"]:
            x = no["id"]
            no.update(nome=meta["cell_type"][x], classe=meta["super_class"][x], subclasse=meta["cell_class"][x],
                      nt=meta["top_nt"][x], fluxo=meta["flow"][x], lado=meta["side"][x], sinal=int(cerebro.sinal[x]))
        for f in g.get("resumo", {}).get("freios", []):
            f["nome"] = meta["cell_type"][f["id"]]
        return g

    while True:
        job = jobs.get()
        if job is None:
            return
        rid, moscas = job["rid"], job["moscas"]
        try:
            for m in moscas:
                c, ver, dado = m.get("mem") or (None, None, None)
                if c is not None and versao.get(c) != ver:
                    cerebro.memoria[c] = dado
                    versao[c] = ver
            dur = moscas[0]["dur"]
            for ini in range(0, len(moscas), lote):
                parte = moscas[ini:ini + lote]
                brutos = [([], []) for _ in parte]
                for agora, pedacos in cerebro.rodar_lote([(m["hz"], m["modo"], m["colonia"]) for m in parte], dur):
                    for m, (bt, bi), (ts, iss) in zip(parte, pedacos, brutos):
                        ts.append(bt); iss.append(bi)
                        if m["vivo"] and m["kv"] is not None:
                            saida.put(("pedaco", rid, m["kv"], [round(float(x), 1) for x in bt], [int(x) for x in bi], int(round(agora)), dur))
                for m, (ts, iss) in zip(parte, brutos):
                    t, i = np.concatenate(ts), np.concatenate(iss)
                    lado = _ficha(cerebro, meta, grafo, m["hz"], m["modo"], m["colonia"], t, i, m["kv"] is not None)
                    saida.put(("feito", rid, m["k"], lado, t, i))
        except Exception as e:
            traceback.print_exc()
            saida.put(("erro", rid, str(e)))


class Piscina:
    def __init__(self, dados, quantos=1, gpus=0):
        self.ctx = mp.get_context("spawn")
        self.jobs = self.ctx.Queue()
        self.saida = self.ctx.Queue()
        self.quantos = quantos
        self.motor = ""  # só se sabe quando o primeiro cérebro fica pronto
        self.filas = {}
        self.ids = itertools.count(1)
        self.trava = threading.Lock()
        self.prontos = 0
        self.pronto = threading.Event()
        vazio = (np.zeros(0, np.int64), np.zeros(0, np.float32))
        self.memoria = {c: vazio for c in range(4)}  # 3 jogadores + os rebeldes
        self.versao = {c: 0 for c in range(4)}
        self.premios = {c: 0 for c in range(4)}
        self.dados = dados
        self.procs = []
        self._espera_primeiro = threading.Event()
        self.gpus = gpus
        self.gpu_filas = [self.ctx.Queue() for _ in range(gpus)]
        self.gpu_prontas = []
        threading.Thread(target=self._ler, daemon=True).start()
        threading.Thread(target=self._iniciar, daemon=True).start()

    def _iniciar(self):
        # o primeiro compila o código da rede; os outros reaproveitam o resultado
        for n in range(self.quantos):
            p = self.ctx.Process(target=_trabalhador, args=(n, self.dados, self.jobs, self.saida), daemon=True)
            p.start()
            self.procs.append(p)
            if n == 0:
                self._espera_primeiro.wait()
                if self.motor == "brian2" and self.quantos > 1 and not os.environ.get("ENXAME_TRABALHADORES"):
                    self.quantos = 1  # cada cópia do Brian2 pesa 2 a 3 GB
                    break
        for n, fila in enumerate(self.gpu_filas):
            p = self.ctx.Process(target=_trabalhador_gpu, args=(n, self.dados, fila, self.saida), daemon=True)
            p.start()
            self.procs.append(p)

    def _ler(self):
        while True:
            m = self.saida.get()
            if m[0] == "pronto":
                self.prontos += 1
                self.motor = m[2]
                if self.prontos == 1:
                    self._espera_primeiro.set()
                    self.pronto.set()  # o jogo já pode começar com o primeiro
                print(f"cérebro {self.prontos}/{self.quantos} pronto", flush=True)
            elif m[0] == "gpu_pronta":
                self.gpu_prontas.append(m[1])
                print(f"placa de vídeo {len(self.gpu_prontas)}/{self.gpus} pronta", flush=True)
            elif m[0] == "morreu":
                print("um trabalhador do cérebro caiu (veja o erro acima)", flush=True)
                self._espera_primeiro.set()
            else:
                fila = self.filas.get(m[1])
                if fila is not None:
                    fila.put(m)

    def _mem(self, colonia):
        if colonia is None or self.versao[colonia] == 0:
            return None
        return (colonia, self.versao[colonia], self.memoria[colonia])

    def esquecer(self):
        with self.trava:
            for c in range(4):
                self.memoria[c] = (np.zeros(0, np.int64), np.zeros(0, np.float32))
                self.versao[c] += 1
                self.premios[c] = 0

    def conexoes(self, c):
        return len(self.memoria[c][0])

    def resumo(self):
        return [{"premios": self.premios[c], "conexoes": self.conexoes(c)} for c in range(4)]

    def premiar(self, colonia, t, i):
        rid = next(self.ids)
        fila = self.filas[rid] = queue.Queue()
        try:
            with self.trava:
                mem = self._mem(colonia)
            self.jobs.put({"rid": rid, "op": "premiar", "colonia": colonia, "t": t, "i": i, "mem": mem})
            m = fila.get()
            if m[0] == "erro":
                raise RuntimeError(m[2])
            with self.trava:
                self.memoria[colonia] = m[2]
                self.versao[colonia] += 1
                self.premios[colonia] += 1
        finally:
            self.filas.pop(rid, None)

    def atender(self, tipo, lados, saida=None, gpu=False):
        """lados: lista de (hz, modo, colonia, marca, dur). Com `saida`, manda pedaços à medida que chegam."""
        if tipo == "esquecer":
            self.esquecer()
            return {"ok": True}
        rid = next(self.ids)
        fila = self.filas[rid] = queue.Queue()
        # na tela cabem até 8 atacantes e 6 defensoras; as outras simulam igual e entram só no placar
        tela, vistas = [], {}
        for l in lados:
            vistas[l[3]] = vistas.get(l[3], 0) + 1
            cabe = vistas[l[3]] <= (6 if l[3] == "d" else 8)
            tela.append(sum(x is not None for x in tela) if cabe else None)
        try:
            if saida is not None:
                saida.put({"hz": [l[0] for l, kv in zip(lados, tela) if kv is not None],
                           "lado": [l[3] for l, kv in zip(lados, tela) if kv is not None]})
            with self.trava:
                mems = [self._mem(l[2]) for l in lados]
            moscas = [{"rid": rid, "op": "mosca", "k": k, "kv": tela[k], "hz": hz, "modo": modo, "colonia": colonia,
                       "dur": dur, "vivo": saida is not None, "mem": mems[k]}
                      for k, (hz, modo, colonia, marca, dur) in enumerate(lados)]
            # a placa guarda as conexões na ordem do motor em C; com o Brian2 a memória não bateria
            placas = list(self.gpu_prontas) if gpu and (self.motor != "brian2" or os.environ.get("ENXAME_FALSO")) else []
            if placas:  # divide a batalha entre as placas
                for n, placa in enumerate(placas):
                    if moscas[n::len(placas)]:
                        self.gpu_filas[placa].put({"rid": rid, "moscas": moscas[n::len(placas)]})
            else:
                for m in moscas:
                    self.jobs.put(m)
            resultado, brutos = [None] * len(lados), [None] * len(lados)
            falta = len(lados)
            while falta:
                m = fila.get()
                if m[0] == "erro":
                    raise RuntimeError(m[2])
                if m[0] == "pedaco":
                    _, _, k, t, i, agora, dur = m
                    saida.put({"k": k, "t": t, "i": i, "agora": agora, "dur": dur})
                elif m[0] == "feito":
                    _, _, k, lado, t, i = m
                    resultado[k], brutos[k] = lado, (t, i, lados[k][2])
                    falta -= 1
                    if saida is not None and tela[k] is not None:  # o grafo sai assim que a mosca termina
                        saida.put({"k": tela[k], "grafo": lado["grafo"], "mn9": lado["mn9"]})
        finally:
            self.filas.pop(rid, None)
        r = {"lados": resultado, "a": resultado[0]["mn9"]}
        marca = [l[3] for l in lados]
        if tipo == "moscas":
            r["a"] = sum(x["mn9"] for x, m in zip(resultado, marca) if m == "a")
            r["d"] = sum(x["mn9"] for x, m in zip(resultado, marca) if m == "d")
            vencedora = "a" if r["a"] > r["d"] else "d"
            k = marca.index(vencedora)  # só a primeira mosca vencedora é premiada
            if brutos[k][2] is not None:
                self.premiar(brutos[k][2], brutos[k][0], brutos[k][1])
            r["marca"] = marca
        elif tipo == "batalha":
            r["d"] = resultado[1]["mn9"]
            t, i, vencedora = brutos[0 if r["a"] > r["d"] else 1]
            self.premiar(vencedora, t, i)
        elif tipo == "lab":  # várias moscas iguais, sem prêmio: contagens e o caminho de uma delas
            return {"mn9": [x["mn9"] for x in resultado], "grafo": next((x["grafo"] for x in resultado if x["grafo"]), None),
                    "disparos": [len(t) for t, _, _ in brutos], "motor": self.motor}
        elif tipo == "treinar":
            t, i, c = brutos[0]
            self.premiar(c, t, i)
        else:
            r["d"] = resultado[1]["mn9"]
        r["memoria"] = self.resumo()
        r["lados"] = [x for x, kv in zip(resultado, tela) if kv is not None]
        r["motor"] = "gpu" if placas else "cpu"
        return r
