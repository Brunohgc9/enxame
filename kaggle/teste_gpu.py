# TESTE DE GPU: quantos cérebros por segundo o motor de GPU do jogo simula, comparado com o motor em C na CPU.
import os, subprocess, sys, threading, time
W = "/kaggle/working"
JOGO, DADOS = W + "/motor_teste", W + "/repo"
os.makedirs(JOGO, exist_ok=True)
for nome, texto in ARQUIVOS.items():
    open(os.path.join(JOGO, nome), "w", encoding="utf-8").write(texto)
subprocess.run([sys.executable, "-m", "pip", "-q", "install", "brian2", "cython", "joblib", "pandas", "pyarrow", "numpy==" + __import__("importlib.metadata").metadata.version("numpy")])
if not os.path.exists(DADOS):
    subprocess.run(["git", "clone", "-q", "--depth", "1", "https://github.com/philshiu/Drosophila_brain_model", DADOS], check=True)
sys.path.insert(0, JOGO)
import numpy as np
import torch
from motor_c import CerebroC
from motor_gpu import CerebroGPU

placas = torch.cuda.device_count()
assert placas, "sem GPU: Settings -> Accelerator -> GPU T4 x2"
print("placas:", [torch.cuda.get_device_name(i) for i in range(placas)], flush=True)

nucleos = os.cpu_count() or 4
cpus = [CerebroC(DADOS) for _ in range(nucleos)]
cpus[0].rodar(90)
contas = [None] * nucleos
def na_cpu(k):
    contas[k] = [cpus[k].mn9_disparos(cpus[k].rodar(90)[1]) for _ in range(10)]
t = time.time()
fios = [threading.Thread(target=na_cpu, args=(k,)) for k in range(nucleos)]
[f.start() for f in fios]; [f.join() for f in fios]
cpu = 10 * nucleos / (time.time() - t)
print(f"CPU ({nucleos} núcleos, motor em C): {cpu:.1f} cérebros/s | MN9 {np.mean(contas):.1f}", flush=True)

gpus = [CerebroGPU(DADOS, f"cuda:{i}") for i in range(placas)]
melhor = 0.0
for lote in (1, 8, 32, 64, 128, 256, 512):
    try:
        mn9 = [None] * placas
        def na_gpu(k):
            for _, res in gpus[k].rodar_lote([(90, "normal", None)] * lote, duracao=200, passo=200):
                mn9[k] = [gpus[k].mn9_disparos(i) for _, i in res]
        t = time.time()
        fios = [threading.Thread(target=na_gpu, args=(k,)) for k in range(placas)]
        [f.start() for f in fios]; [f.join() for f in fios]
        dt = time.time() - t
        assert all(x is not None for x in mn9), "uma das placas falhou (veja o erro acima)"
        por_s = lote * placas / dt
        melhor = max(melhor, por_s)
        print(f"GPU {lote * placas:5d} cérebros juntos: {dt:7.1f} s -> {por_s:7.1f} cérebros/s | MN9 {np.mean(mn9):.1f}", flush=True)
        if dt > 240:
            break
    except Exception as erro:
        print(f"{lote} por placa: não rodou ({str(erro)[:300]})", flush=True)
        break
print(f"\n=== RESULTADO ===\nGPU: {melhor:.1f} cérebros/s | CPU: {cpu:.1f} cérebros/s | GPU/CPU = {melhor / cpu:.2f}x")
