# Uma célula só: instala, copia o jogo, liga 5 cérebros na CPU mais as placas de vídeo, e o túnel com chave.
import glob, json, os, re, secrets, shutil, stat, subprocess, sys, time, urllib.request

W = "/kaggle/working"
print("1/5 instalando o simulador...", flush=True)
subprocess.run([sys.executable, "-m", "pip", "-q", "install", "brian2", "cython", "joblib", "pandas", "pyarrow", "numpy==" + __import__("importlib.metadata").metadata.version("numpy")], check=True)
print("2/5 baixando o connectoma...", flush=True)
if not os.path.exists(W + "/repo"):
    subprocess.run(["git", "clone", "-q", "--depth", "1", "https://github.com/philshiu/Drosophila_brain_model", W + "/repo"], check=True)
assert os.path.exists(W + "/repo/Connectivity_783.parquet"), "o connectoma não veio: a Internet está ligada?"

print("3/5 copiando o jogo...", flush=True)
jogo = glob.glob("/kaggle/input/**/enxame/web/visao.js", recursive=True)
assert jogo, "não achei o jogo em /kaggle/input"
shutil.copytree(os.path.dirname(os.path.dirname(jogo[-1])), W + "/enxame", dirs_exist_ok=True)
# por cima, a versão nova (GPU, crimes, nascimentos, prisioneiras)
novo = glob.glob("/kaggle/input/**/gpu3/motor_gpu.py", recursive=True)
assert novo, "não achei a versão nova em /kaggle/input"
shutil.copytree(os.path.dirname(novo[-1]), W + "/enxame", dirs_exist_ok=True)

print("4/5 ligando 5 cérebros (alguns minutos)...", flush=True)
cf = W + "/cloudflared"
if not os.path.exists(cf):
    urllib.request.urlretrieve("https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64", cf)
os.chmod(cf, os.stat(cf).st_mode | stat.S_IEXEC)
chave = secrets.token_urlsafe(9)
env = dict(os.environ, ENXAME_REMOTO="1", ENXAME_CHAVE=chave, ENXAME_PORTA="8765")
servidor = subprocess.Popen([sys.executable, "-B", "servidor.py", W + "/repo", "5"], cwd=W + "/enxame", env=env,
                            stdout=open(W + "/servidor.log", "w"), stderr=subprocess.STDOUT, start_new_session=True)
estado = {}
for _ in range(180):
    time.sleep(5)
    try:
        estado = json.load(urllib.request.urlopen("http://127.0.0.1:8765/status", timeout=3))
    except Exception:
        pass
    if (estado.get("cerebros") == 5 and estado.get("gpus_prontas") == estado.get("gpus")) or servidor.poll() is not None:
        break
print("estado:", estado)
if not estado.get("pronto"):
    print(open(W + "/servidor.log").read()[-3000:])
    raise SystemExit("o cérebro não ficou pronto")

print("5/5 abrindo o túnel...", flush=True)
tunel = subprocess.Popen([cf, "tunnel", "--url", "http://127.0.0.1:8765", "--no-autoupdate", "--protocol", "http2"],
                         stdout=open(W + "/tunel.log", "w"), stderr=subprocess.STDOUT, start_new_session=True)
endereco = None
for _ in range(40):
    time.sleep(3)
    achou = re.search(r"https://(?!api\.)[a-z0-9-]+\.trycloudflare\.com", open(W + "/tunel.log").read())
    if achou:
        endereco = achou.group(0)
        break
if endereco:
    print("\nABRA: " + endereco + "/?chave=" + chave)
else:
    print(open(W + "/tunel.log").read()[-2500:])
