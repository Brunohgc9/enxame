"""Confere o servidor de ponta a ponta:  python testar.py  (usa o cérebro de verdade)

  python testar.py --rapido   cérebro de mentira: testa só as rotas, sem baixar dados
"""
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request

AQUI = os.path.dirname(os.path.abspath(__file__))
PORTA = "8799"
BASE = f"http://127.0.0.1:{PORTA}"
falso = "--rapido" in sys.argv
dados = os.environ.get("ENXAME_DADOS") or os.path.join(AQUI, "repo")
falhas = []


def pedir(rota, corpo=None):
    pedido = urllib.request.Request(BASE + rota, data=None if corpo is None else json.dumps(corpo).encode(),
                                    headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(pedido, timeout=120) as r:
            return r.status, r.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()


def conferir(nome, certo, detalhe=""):
    print(("  ok    " if certo else "  FALHA ") + nome + ("" if certo else f"  {detalhe[:200]}"), flush=True)
    if not certo:
        falhas.append(nome)


def json_de(rota, corpo=None):
    codigo, texto = pedir(rota, corpo)
    return codigo, json.loads(texto) if texto.startswith("{") else {}


ambiente = dict(os.environ, ENXAME_PORTA=PORTA, ENXAME_REDE="", ENXAME_REMOTO="", ENXAME_FALSO="1" if falso else "")
servidor = subprocess.Popen([sys.executable, "-B", os.path.join(AQUI, "servidor.py"), dados], env=ambiente,
                            start_new_session=os.name != "nt")
try:
    for _ in range(600):
        time.sleep(1)
        if servidor.poll() is not None:
            sys.exit("o servidor não ligou")
        try:
            if json_de("/status")[1].get("pronto"):
                break
        except OSError:
            pass
    else:
        sys.exit("o cérebro não ficou pronto em 10 minutos")
    for arquivo in ("/", "/jogo.js", "/comandos.js", "/aprender.html", "/laboratorio.html", "/cerebros.html", "/cerebro/info.json"):
        conferir("página " + arquivo, pedir(arquivo)[0] == 200)
    c, r = json_de("/batalha", {"a": 3, "d": 2, "ca": 0, "cd": 1})
    conferir("batalha", c == 200 and "a" in r and "d" in r, str(r))
    c, r = json_de("/moscas", {"a": 3, "d": 2, "ca": 0, "cd": 1})
    conferir("uma simulação por mosca", c == 200 and len(r.get("lados", [])) == 5, str(r))
    c, texto = pedir("/vivo/moscas", {"a": 2, "d": 2, "ca": 0, "cd": 1})
    linhas = [json.loads(x) for x in texto.splitlines() if x]
    conferir("transmissão ao vivo", c == 200 and linhas and "fim" in linhas[-1], texto)
    c, r = json_de("/treinar", {"c": 0})
    conferir("treino (aprendizado)", c == 200 and r.get("memoria", [{}])[0].get("premios", 0) >= 1, str(r))
    for modo in ("embaralhado", "aleatorio"):
        c, r = json_de("/prova", {"modo": modo})
        conferir("prova " + modo, c == 200 and "d" in r, str(r))
    c, r = json_de("/laboratorio", {"hz": 70, "vezes": 4})
    conferir("laboratório", c == 200 and len(r.get("mn9", [])) == 4, str(r))
    conferir("esquecer", json_de("/esquecer", {})[0] == 200)
    conferir("pedido inválido é recusado", pedir("/batalha", {"a": 99})[0] == 400)

    c, sala = json_de("/sala/abrir", {})
    conferir("sala: abrir", c == 200 and "codigo" in sala, str(sala))
    codigo = sala.get("codigo")
    c, eu = json_de("/sala/entrar", {"codigo": codigo, "pais": {"nome": "Teste"}})
    conferir("sala: entrar", c == 200 and "token" in eu, str(eu))
    quem = {"codigo": codigo, "token": eu.get("token")}
    conferir("sala: foto", json_de("/sala/foto", {"foto": {"turno": 1}})[0] == 200)
    c, r = json_de("/sala/ver", quem)
    conferir("sala: ver", c == 200 and r.get("foto") == {"turno": 1}, str(r))
    conferir("sala: agir", json_de("/sala/agir", {**quem, "acao": {"tipo": "fimAtaque"}})[0] == 200)
    c, r = json_de("/sala/acoes", {})
    conferir("sala: anfitrião recebe a ação", c == 200 and "fimAtaque" in json.dumps(r), str(r))
    conferir("sala: fechar", json_de("/sala/fechar", {})[0] == 200)
finally:
    # os cérebros são processos filhos: encerra a árvore inteira, senão eles ficam rodando
    if os.name == "nt":
        subprocess.run(["taskkill", "/T", "/F", "/PID", str(servidor.pid)], capture_output=True)
    else:
        import signal
        os.killpg(servidor.pid, signal.SIGTERM)
    servidor.wait(timeout=30)
print("tudo certo" if not falhas else f"{len(falhas)} falha(s): {', '.join(falhas)}")
sys.exit(bool(falhas))
