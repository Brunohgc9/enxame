"""O mesmo cérebro do motor.py, simulado em C (nucleo.c): bem mais rápido e leve que o Brian2.

A análise (caminho, grafo, aprendizado) é herdada do motor.py. As conexões ficam num arquivo pronto
ao lado dos dados e são mapeadas na memória, então vários trabalhadores dividem a mesma cópia.
"""
import ctypes
import hashlib
import os
import subprocess
import sys
import tempfile

import numpy as np
import pandas as pd

from motor import GAS, Cerebro
from motor_ids import ACUCAR, MN9

AQUI = os.path.dirname(os.path.abspath(__file__))
DT, VTH, W_SINAPSE = 0.1, -45.0, 0.275
CHUTE = W_SINAPSE * 250
VCVARS = r"C:\Program Files\Microsoft Visual Studio\2022\{}\VC\Auxiliary\Build\vcvars64.bat"


def _achar_vs():
    """Outras versões do Visual Studio: pergunta ao vswhere, que o instalador deixa sempre no mesmo lugar."""
    onde = os.path.expandvars(r"%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe")
    if not os.path.exists(onde):
        return None
    r = subprocess.run([onde, "-latest", "-products", "*", "-find", r"VC\Auxiliary\Build\vcvars64.bat"],
                       capture_output=True, text=True)
    return next(iter(r.stdout.splitlines()), None)


def compilar():
    """Compila nucleo.c uma vez (MSVC no Windows, gcc no Linux) e devolve o caminho da biblioteca."""
    fonte = os.path.join(AQUI, "nucleo.c")
    with open(fonte, "rb") as f:
        marca = hashlib.sha1(f.read()).hexdigest()[:10]
    pasta = os.path.join(tempfile.gettempdir(), "enxame-nucleo")
    os.makedirs(pasta, exist_ok=True)
    pronto = os.path.join(pasta, f"nucleo-{marca}" + (".dll" if os.name == "nt" else ".so"))
    if os.path.exists(pronto):
        return pronto
    if os.name == "nt":
        vc = next((v for v in map(VCVARS.format, ("Professional", "Community", "Enterprise", "BuildTools"))
                   if os.path.exists(v)), None) or _achar_vs()
        if not vc:
            raise RuntimeError("compilador C (Visual Studio) não encontrado")
        roteiro = os.path.join(pasta, "compilar.bat")
        with open(roteiro, "w") as f:
            f.write(f'@echo off\ncall "{vc}" >nul 2>&1\ncd /d "{pasta}"\n'
                    f'cl /nologo /O2 /arch:AVX2 /fp:precise /LD "{fonte}" /Fe:"{pronto}" >compilar.log 2>&1\n')
        subprocess.run(["cmd", "/c", roteiro], check=False)
    else:
        meio = f"{pronto}.{os.getpid()}"  # só ganha o nome final depois de compilado por inteiro
        subprocess.run(["gcc", "-O3", "-march=native", "-ffp-contract=off", "-shared", "-fPIC", fonte, "-o", meio],
                       check=True)
        os.replace(meio, pronto)
    if not os.path.exists(pronto):
        raise RuntimeError(f"nucleo.c não compilou (veja {pasta})")
    return pronto


def _conexoes(dados):
    """Conexões agrupadas por neurônio de origem. Monta uma vez e guarda em dados/rapido/."""
    pasta = os.path.join(dados, "rapido")
    nomes = ("ini", "origem", "destino", "peso64")
    caminhos = [os.path.join(pasta, n + ".npy") for n in nomes]
    if not all(map(os.path.exists, caminhos)):
        os.makedirs(pasta, exist_ok=True)
        n = len(pd.read_csv(os.path.join(dados, "Completeness_783.csv"), index_col=0))
        con = pd.read_parquet(os.path.join(dados, "Connectivity_783.parquet"),
                              columns=["Presynaptic_Index", "Postsynaptic_Index", "Excitatory x Connectivity"])
        origem = con["Presynaptic_Index"].to_numpy(np.int32)
        ordem = np.argsort(origem, kind="stable")
        ini = np.zeros(n + 1, np.int64)
        ini[1:] = np.cumsum(np.bincount(origem, minlength=n))
        vetores = (ini, origem[ordem], con["Postsynaptic_Index"].to_numpy(np.int32)[ordem],
                   (con["Excitatory x Connectivity"].to_numpy(np.float64)[ordem] * W_SINAPSE))  # mV, precisão do Brian2
        for caminho, vetor in zip(caminhos, vetores):
            with open(caminho + ".tmp", "wb") as f:
                np.save(f, vetor)
            os.replace(caminho + ".tmp", caminho)
    return [np.load(c, mmap_mode="r") for c in caminhos]


class CerebroC(Cerebro):
    unidade = W_SINAPSE  # aqui os pesos ficam em mV

    def __init__(self, dados):
        self.lib = ctypes.CDLL(compilar())
        self.lib.simular.restype = ctypes.c_int64
        self.ids = list(pd.read_csv(os.path.join(dados, "Completeness_783.csv"), index_col=0).index)
        indice = {f: i for i, f in enumerate(self.ids)}
        n = self.n = len(self.ids)
        self.ini, self.origem, self.destino, self.mv = _conexoes(dados)
        self.pesos = self.mv  # em mV, direto do arquivo mapeado (todos os trabalhadores dividem)

        acucar = np.array([indice[i] for i in ACUCAR if i in indice], np.int32)
        sorteados = np.random.default_rng(1).choice(
            np.setdiff1d(np.arange(n), acucar), len(acucar), replace=False).astype(np.int32)
        self.entradas = (acucar, sorteados)
        self.mn9, self.acucar = indice[MN9], set(acucar.tolist())
        self.sem_refratario = np.zeros(n, np.uint8)
        self.sem_refratario[acucar] = 1
        soma = np.bincount(self.origem, weights=np.sign(self.mv), minlength=n)
        self.sinal = np.where(soma >= 0, 1, -1)

        self.v = np.empty(n, np.float64)
        self.g = np.empty(n, np.float64)
        self.livre = np.empty(n, np.int32)
        self.marca = np.zeros(n, np.uint8)
        self.fila = np.empty((18, n), np.int32)
        self.fila_n = np.zeros(18, np.int32)
        self.ativo = np.zeros(n, np.uint8)
        self.lista = np.empty(n, np.int32)
        self.n_ativos = np.zeros(1, np.int32)
        self.semente = np.array([int.from_bytes(os.urandom(8), "little") | 1], np.uint64)
        self.saida_t = np.empty(8_000_000, np.int32)
        self.saida_i = np.empty(8_000_000, np.int32)
        self.esquecer()

    def _candidatas(self, i):
        """Só as conexões que saem de quem disparou: não precisa olhar os 15 milhões."""
        quem = np.unique(i)
        de, ate = self.ini[quem], self.ini[quem + 1]
        quantas = ate - de
        total = int(quantas.sum())
        return np.repeat(de - (np.cumsum(quantas) - quantas), quantas) + np.arange(total)

    def _pesos_do_modo(self, modo, colonia):
        """(pesos em mV, ganho, limiar) desta mosca."""
        peso, ganho, limiar = self.mv, 1.0, VTH
        if modo == "embaralhado":
            peso = np.random.default_rng().permutation(self.mv)
        aprendidas, fator = self.memoria[colonia] if colonia is not None else (None, None)
        if aprendidas is not None and len(aprendidas):
            peso = np.array(peso)
            peso[aprendidas] = self.mv[aprendidas] * fator
        if modo.startswith("calar:"):  # laboratório: estes neurônios não falam com ninguém
            peso = np.array(peso)
            for x in map(int, modo[6:].split(",")):
                peso[self.ini[x]:self.ini[x + 1]] = 0
        if modo == "gas":
            ganho = GAS
        if modo.startswith("genes:"):
            ganho, mais = map(float, modo.split(":")[1:])
            limiar = VTH + mais
        return peso, ganho, limiar

    def rodar_fluxo(self, hz, modo="normal", colonia=None, duracao=200, passo=25, forcados=None):
        peso, ganho, limiar = self._pesos_do_modo(modo, colonia)
        entradas = self.entradas[1 if modo == "aleatorio" else 0]
        self.v.fill(-52.0)
        self.g.fill(0)
        self.livre.fill(0)
        self.fila_n.fill(0)
        self.marca.fill(0)
        self.ativo.fill(0)
        self.n_ativos.fill(0)
        passos, por_pedaco = round(duracao / DT), round(passo / DT)
        p = lambda a: a.ctypes.data_as(ctypes.c_void_p)
        s = 0
        while s < passos:
            quantos = min(por_pedaco, passos - s)
            pedaco = None if forcados is None else p(forcados[s:s + quantos])
            total = self.lib.simular(
                ctypes.c_int32(self.n), p(self.ini), p(self.destino), p(peso),
                ctypes.c_double(ganho), ctypes.c_float(limiar),
                p(entradas), ctypes.c_int32(len(entradas)), ctypes.c_double(hz * DT / 1000), ctypes.c_float(CHUTE),
                p(self.sem_refratario), p(self.v), p(self.g), p(self.livre), p(self.marca),
                p(self.fila), p(self.fila_n), p(self.semente), p(self.ativo), p(self.lista), p(self.n_ativos), ctypes.c_int32(s), ctypes.c_int32(quantos), pedaco,
                p(self.saida_t), p(self.saida_i), ctypes.c_int64(len(self.saida_t)))
            if total < 0:
                raise RuntimeError("disparos demais para guardar")
            s += quantos
            yield self.saida_t[:total] * DT, self.saida_i[:total].astype(np.int64), round(s * DT)

    def rodar(self, hz, modo="normal", colonia=None, duracao=200, forcados=None):
        partes = [(t, i) for t, i, _ in self.rodar_fluxo(hz, modo, colonia, duracao, duracao, forcados)]
        return np.concatenate([t for t, _ in partes]), np.concatenate([i for _, i in partes])


if __name__ == "__main__":  # medida rápida: python motor_c.py PASTA_DOS_DADOS
    import time
    c = CerebroC(sys.argv[1])
    for hz in (60, 70, 90):
        t0 = time.time()
        contas = [c.mn9_disparos(c.rodar(hz)[1]) for _ in range(10)]
        print(f"{hz} Hz: MN9 média {np.mean(contas):.1f} {contas}  {(time.time() - t0) / 10:.2f} s por mosca")
