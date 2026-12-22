# Uma célula só: instala, copia o jogo, liga os cérebros (motor em C) e o túnel com chave.
import glob, json, os, re, secrets, shutil, signal, stat, subprocess, sys, time, urllib.request, zipfile

W = "/kaggle/working"
os.makedirs(W, exist_ok=True)
# rodou a célula de novo: desliga o servidor e o túnel anteriores (senão a porta fica ocupada)
for pid in filter(str.isdigit, os.listdir("/proc")):
    try:
        cmd = open(f"/proc/{pid}/cmdline", "rb").read().split(b"\0")
        if b"servidor.py" in cmd or cmd[0].endswith(b"/cloudflared"):
            os.killpg(int(pid), signal.SIGKILL)  # o grupo inteiro: os cérebros vão junto
    except (OSError, IndexError):
        pass
time.sleep(2)
print("1/5 instalando o simulador...", flush=True)
if subprocess.run([sys.executable, "-m", "pip", "-q", "install", "brian2", "cython", "joblib", "pandas", "pyarrow", "numpy==" + __import__("importlib.metadata").metadata.version("numpy")]).returncode:
    print("aviso: o pip falhou (a Internet está ligada?); tentando com o que já vem no Kaggle")
print("2/5 baixando o connectoma...", flush=True)
if not os.path.exists(W + "/repo"):
    subprocess.run(["git", "clone", "-q", "--depth", "1", "https://github.com/philshiu/Drosophila_brain_model", W + "/repo"], check=True)
assert os.path.exists(W + "/repo/Connectivity_783.parquet"), "o connectoma não veio: a Internet está ligada?"

print("3/5 copiando o jogo...", flush=True)
def achar(raiz):  # a pasta mais nova que tem o jogo inteiro
    pastas = [os.path.dirname(p) for p in glob.glob(raiz + "/**/nucleo.c", recursive=True)]
    pastas = [p for p in pastas if os.path.exists(p + "/servidor.py") and os.path.exists(p + "/web/index.html")]
    return max(pastas, key=lambda p: os.path.getmtime(p + "/servidor.py"), default=None)


jogo = achar("/kaggle/input")
zips = glob.glob("/kaggle/input/**/enxame_tudo*.zip", recursive=True)
if not jogo and zips:  # o Kaggle não descompactou o zip sozinho
    zipfile.ZipFile(max(zips, key=os.path.getmtime)).extractall(W + "/pacote")
    jogo = achar(W + "/pacote")
assert jogo, "não achei o jogo em /kaggle/input: envie o enxame_tudo.zip como Dataset"
print("      usando", jogo)
# copyfile não leva junto o "só leitura" de /kaggle/input, então dá para rodar de novo
for pasta, _, arquivos in os.walk(jogo):
    destino = os.path.join(W + "/enxame", os.path.relpath(pasta, jogo))
    os.makedirs(destino, exist_ok=True)
    for a in arquivos:
        shutil.copyfile(os.path.join(pasta, a), os.path.join(destino, a))
quantos = max(2, min(8, os.cpu_count() or 4))

print(f"4/5 ligando {quantos} cérebros (alguns minutos)...", flush=True)
cf = W + "/cloudflared"
if not os.path.exists(cf):
    urllib.request.urlretrieve("https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64", cf)
os.chmod(cf, os.stat(cf).st_mode | stat.S_IEXEC)
chave = secrets.token_urlsafe(9)
env = dict(os.environ, ENXAME_REMOTO="1", ENXAME_CHAVE=chave, ENXAME_PORTA="8765")
servidor = subprocess.Popen([sys.executable, "-B", "servidor.py", W + "/repo", str(quantos)], cwd=W + "/enxame", env=env,
                            stdout=open(W + "/servidor.log", "w"), stderr=subprocess.STDOUT, start_new_session=True)
estado = {}
for _ in range(180):
    time.sleep(5)
    try:
        estado = json.load(urllib.request.urlopen("http://127.0.0.1:8765/status", timeout=3))
    except Exception:
        pass
    if (estado.get("cerebros", 0) > 0 and estado.get("cerebros") == estado.get("trabalhadores")
            and estado.get("gpus_prontas") == estado.get("gpus")) or servidor.poll() is not None:
        break
print("estado:", estado)
if not estado.get("pronto"):
    print(open(W + "/servidor.log").read()[-3000:])
    raise SystemExit("o cérebro não ficou pronto")
if estado.get("motor") != "c" or estado.get("gpus_prontas") != estado.get("gpus"):
    print("ATENÇÃO: algo não subiu como devia; fim do registro:")
    print(open(W + "/servidor.log").read()[-3000:])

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
if not endereco:
    print(open(W + "/tunel.log").read()[-2500:])
    raise SystemExit("o túnel não abriu: rode a célula de novo")
print("\nABRA: " + endereco + "/?chave=" + chave)
print("\nDeixe esta célula rodando enquanto joga.", flush=True)
while servidor.poll() is None and tunel.poll() is None:  # célula ocupada: a sessão não fica ociosa
    time.sleep(60)
print("o servidor ou o túnel parou. Fim do registro:")
print(open(W + "/servidor.log").read()[-2000:])
