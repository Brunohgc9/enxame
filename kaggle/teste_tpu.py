# TESTE DE TPU: cole TUDO numa célula de um notebook do Kaggle com Accelerator = TPU e Internet ligada.
# Mede quantos cérebros de mosca por segundo a TPU simula e, se o enxame_tudo.zip estiver em "Add Input",
# compara com o motor em C na CPU da mesma máquina. Não muda nada no jogo.
import glob, math, os, subprocess, sys, time, zipfile

import numpy as np
import pandas as pd
import jax
import jax.numpy as jnp
from jax import lax

W_PASTA = os.environ.get("ENXAME_TESTE_PASTA", "/kaggle/working")
DADOS = os.environ.get("ENXAME_TESTE_DADOS", W_PASTA + "/repo")

# as mesmas constantes do motor do jogo (motor_gpu.py)
DT, V0, VRST, VTH = 0.1, -52.0, -52.0, -45.0
T_MEMBRANA, T_SINAPSE = 20.0, 5.0
REFRATARIO, ATRASO = 22, 18
W_SINAPSE = 0.275
CHUTE = W_SINAPSE * 250
PASSOS = 2000  # 200 ms de cérebro, como numa batalha
K, E = 256, 65536  # teto, por passo, de neurônios disparando e de conexões acionadas (formato fixo para a TPU)
AM, AG = math.exp(-DT / T_MEMBRANA), math.exp(-DT / T_SINAPSE)
CG = T_SINAPSE / (T_MEMBRANA - T_SINAPSE) * (AM - AG)
ACUCAR = [
    720575940624963786, 720575940630233916, 720575940637568838, 720575940638202345, 720575940617000768,
    720575940630797113, 720575940632889389, 720575940621754367, 720575940621502051, 720575940640649691,
    720575940639332736, 720575940616885538, 720575940639198653, 720575940620900446, 720575940617937543,
    720575940632425919, 720575940633143833, 720575940612670570, 720575940628853239, 720575940629176663,
    720575940611875570]
MN9 = 720575940660219265


def carregar():
    if not os.path.exists(DADOS):
        subprocess.run(["git", "clone", "-q", "--depth", "1",
                        "https://github.com/philshiu/Drosophila_brain_model", DADOS], check=True)
    ids = list(pd.read_csv(DADOS + "/Completeness_783.csv", index_col=0).index)
    indice = {f: i for i, f in enumerate(ids)}
    n = len(ids)
    con = pd.read_parquet(DADOS + "/Connectivity_783.parquet",
                          columns=["Presynaptic_Index", "Postsynaptic_Index", "Excitatory x Connectivity"])
    origem = con["Presynaptic_Index"].to_numpy(np.int32)
    ordem = np.argsort(origem, kind="stable")
    ptr = np.zeros(n + 2, np.int32)  # posição n = "ninguém": zero conexões
    ptr[1:n + 1] = np.cumsum(np.bincount(origem, minlength=n))
    ptr[n + 1] = ptr[n]
    alvo = con["Postsynaptic_Index"].to_numpy(np.int32)[ordem]
    peso = (con["Excitatory x Connectivity"].to_numpy(np.float32)[ordem] * W_SINAPSE).astype(np.float32)
    acucar = np.array([indice[i] for i in ACUCAR if i in indice], np.int32)
    return n, ptr, alvo, peso, acucar, indice[MN9]


def uma_mosca(chave, ptr, alvo, peso, acucar, mn9, hz):
    n = ptr.shape[0] - 2
    rfc = jnp.full(n, REFRATARIO, jnp.int32).at[acucar].set(0)
    estado = (jnp.full(n, V0, jnp.float32), jnp.zeros(n, jnp.float32), jnp.zeros(n, jnp.int32),
              jnp.full((ATRASO, K), n, jnp.int32), jnp.zeros(3, jnp.int32), chave)

    def passo(estado, s):
        v, g, livre_em, fila, conta, chave = estado
        livre = livre_em <= s
        v = jnp.where(livre, V0 + (v - V0) * AM + g * CG, v)
        g = jnp.where(livre, g * AG, g)
        disparou = livre & (v > VTH)
        aberto = livre & ~disparou
        chave, sorteio = jax.random.split(chave)
        sorte = (jax.random.uniform(sorteio, acucar.shape) < hz * DT / 1000) & aberto[acucar]
        v = v.at[acucar].add(sorte * CHUTE)
        # entrega os disparos de 1,8 ms atrás, só pelas conexões de quem disparou
        quem = fila[s % ATRASO]
        grau = ptr[quem + 1] - ptr[quem]
        total = grau.sum()
        dono = jnp.repeat(jnp.arange(K), grau, total_repeat_length=E)
        k = ptr[quem][dono] + jnp.arange(E) - (jnp.cumsum(grau) - grau)[dono]
        k = jnp.minimum(k, alvo.shape[0] - 1)  # as sobras do formato fixo (mascaradas abaixo)
        onde = alvo[k]
        g = g.at[onde].add(jnp.where((jnp.arange(E) < total) & aberto[onde], peso[k], 0.0))
        v = jnp.where(disparou, VRST, v)
        g = jnp.where(disparou, 0.0, g)
        livre_em = jnp.where(disparou, s + rfc, livre_em)
        quantos = disparou.sum()
        fila = fila.at[s % ATRASO].set(jnp.nonzero(disparou, size=K, fill_value=n)[0].astype(jnp.int32))
        estourou = (quantos > K) | (total > E)
        conta = conta + jnp.stack([quantos, disparou[mn9].astype(jnp.int32), estourou.astype(jnp.int32)])
        return (v, g, livre_em, fila, conta, chave), None

    estado, _ = lax.scan(passo, estado, jnp.arange(PASSOS))
    return estado[4]  # (disparos na rede, disparos do MN9, passos em que o teto estourou)


def medir_tpu(n, ptr, alvo, peso, acucar, mn9):
    chips = jax.local_device_count()
    print(f"\n=== {jax.default_backend().upper()}: {chips} chip(s) ===", flush=True)
    lote = jax.vmap(uma_mosca, in_axes=(0, None, None, None, None, None, None))
    rodar = jax.pmap(lote, in_axes=(0, None, None, None, None, None, None))
    melhor = 0.0
    for por_chip in [int(x) for x in os.environ.get("ENXAME_TESTE_LOTES", "1,8,32,64,128").split(",")]:
        try:
            chaves = jax.random.split(jax.random.PRNGKey(0), chips * por_chip)
            chaves = chaves.reshape(chips, por_chip, *chaves.shape[1:])
            args = (chaves, ptr, alvo, peso, acucar, mn9, 90.0)
            t = time.time()
            jax.block_until_ready(rodar(*args))
            primeira = time.time() - t
            t = time.time()
            r = np.asarray(jax.block_until_ready(rodar(*args))).reshape(-1, 3)
            dt = time.time() - t
        except Exception as erro:
            print(f"{por_chip} por chip: não rodou ({str(erro)[:300]})")
            break
        cerebros = chips * por_chip
        melhor = max(melhor, cerebros / dt)
        print(f"{cerebros:5d} cérebros juntos: {dt:7.2f} s -> {cerebros / dt:8.1f} cérebros/s "
              f"(1ª vez, com compilação: {primeira:.0f} s) | rede {r[:, 0].mean():.0f} disparos, "
              f"MN9 {r[:, 1].mean():.1f}" + (f" | TETO ESTOUROU em {int(r[:, 2].sum())} passos" if r[:, 2].any() else ""),
              flush=True)
        if primeira > 600:
            break
    return melhor


def medir_cpu():
    zips = glob.glob("/kaggle/input/**/enxame_tudo*.zip", recursive=True)
    achados = glob.glob("/kaggle/input/**/motor_c.py", recursive=True)
    if not achados and zips:
        zipfile.ZipFile(max(zips, key=os.path.getmtime)).extractall(W_PASTA + "/pacote_teste")
        achados = glob.glob(W_PASTA + "/pacote_teste/**/motor_c.py", recursive=True)
    if not achados:
        print("\n(sem o jogo em Add Input: não comparei com a CPU)")
        return None
    subprocess.run([sys.executable, "-m", "pip", "-q", "install", "brian2", "joblib"])
    sys.path.insert(0, os.path.dirname(achados[0]))
    from concurrent.futures import ThreadPoolExecutor
    from motor_c import CerebroC
    nucleos = os.cpu_count() or 4
    moscas = [CerebroC(DADOS) for _ in range(nucleos)]

    def lutar(c):
        return [c.mn9_disparos(c.rodar(90)[1]) for _ in range(5)]

    lutar(moscas[0])
    t = time.time()
    with ThreadPoolExecutor(nucleos) as grupo:  # o C libera o Python: cada fio usa um núcleo
        contas = [x for parte in grupo.map(lutar, moscas) for x in parte]
    dt = time.time() - t
    print(f"\n=== CPU desta máquina: {nucleos} núcleos ===\n{len(contas)} cérebros em {dt:.2f} s -> "
          f"{len(contas) / dt:.1f} cérebros/s | MN9 {np.mean(contas):.1f}", flush=True)
    return len(contas) / dt


def principal():
    if jax.default_backend() != "tpu" and not os.environ.get("ENXAME_TESTE_SEM_TPU"):
        raise SystemExit("Não achei TPU. Em Settings → Accelerator escolha a TPU e rode de novo.")
    print("carregando o connectoma...", flush=True)
    dados = carregar()
    tpu = medir_tpu(*dados)
    cpu = medir_cpu()
    print("\n=== RESULTADO (mande estas linhas para o Claude) ===")
    print(f"TPU: {tpu:.1f} cérebros/s" + (f" | CPU: {cpu:.1f} cérebros/s | TPU/CPU = {tpu / cpu:.2f}x" if cpu else ""))


principal()
