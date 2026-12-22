"""Serve o jogo em http://127.0.0.1:8765 e roda o cérebro nas batalhas.

uso: python servidor.py PASTA_DO_Drosophila_brain_model [N_TRABALHADORES]

Local: 1 trabalhador (cada cérebro usa ~3 GB de RAM). Em máquina grande (Kaggle), use 5 ou mais.
Variáveis: ENXAME_REMOTO=1 aceita qualquer Host mas exige a chave (ENXAME_CHAVE) nos pedidos;
ENXAME_PORTA muda a porta; ENXAME_REDE=1 deixa amigos da mesma rede entrarem numa sala; ENXAME_FALSO=1 troca o cérebro por um de mentira (só testes).
"""
import hmac
import json
import os
import queue
import re
import secrets
import socket
import sys
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from piscina import Piscina

HZ_ATAQUE = {1: 60, 2: 70, 3: 90}  # força do estímulo por moscas em batalha (grupo)
HZ_DEFESA = {1: 60, 2: 85}
HZ_MOSCA = 60  # estímulo de UMA mosca
MODOS = ("normal", "embaralhado", "aleatorio")

PORTA = int(os.environ.get("ENXAME_PORTA", 8765))
REMOTO = bool(os.environ.get("ENXAME_REMOTO"))
CHAVE = os.environ.get("ENXAME_CHAVE") or (secrets.token_urlsafe(9) if REMOTO else "")
piscina = None
REDE = os.environ.get("ENXAME_REDE") == "1"  # só com isto o servidor ouve além deste PC

# sala de amigos: o servidor só retransmite; quem manda no jogo é o navegador do anfitrião
sala = {"codigo": "", "foto": None, "jogadores": {}, "acoes": []}
trava = threading.Lock()


def limpar_pais(p):
    p = p if isinstance(p, dict) else {}
    texto = lambda k, n: str(p.get(k, ""))[:n].strip()
    cor = texto("cor", 7)
    return {"nome": texto("nome", 24), "lema": texto("lema", 60), "brasao": texto("brasao", 4),
            "governo": texto("governo", 20), "estilo": texto("estilo", 12),
            "cor": cor if re.fullmatch("#[0-9a-fA-F]{6}", cor) else "#3f9d6b"}


def ips_da_rede():
    ips = []
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("10.255.255.255", 1))  # UDP: não envia nada, só descobre a placa usada
            ips.append(s.getsockname()[0])
        ips += socket.gethostbyname_ex(socket.gethostname())[2]
    except OSError:
        pass
    return [ip for ip in dict.fromkeys(ips) if not ip.startswith("127.")]


class Pagina(SimpleHTTPRequestHandler):
    def setup(self):
        if self.client_address[0] != "127.0.0.1":
            self.timeout = 20  # gente de fora não segura conexão aberta
        super().setup()

    def deste_pc(self):
        # origem igual ao endereço que atendeu: só este PC consegue isso, mesmo usando o IP do Wi-Fi
        cliente, meu = self.client_address[0], self.connection.getsockname()[0]
        hosts = (f"127.0.0.1:{PORTA}", f"localhost:{PORTA}") if cliente == "127.0.0.1" else (f"{meu}:{PORTA}",)
        return cliente in ("127.0.0.1", meu) and self.headers.get("Host") in hosts

    def list_directory(self, path):
        if REDE:
            return self.send_error(404)
        return super().list_directory(path)

    def rota_sala(self):
        origem = self.headers.get("Origin")
        if not REMOTO and origem and origem.split("://")[-1] != self.headers.get("Host"):
            return self.responder({"erro": "origem não permitida"}, 403)
        try:
            n = int(self.headers.get("Content-Length", 0))
            anfitria = self.path in ("/sala/abrir", "/sala/foto", "/sala/acoes", "/sala/fechar")
            if anfitria:  # só o navegador deste PC (ou, no túnel, quem tem a chave)
                if not (hmac.compare_digest(self.headers.get("X-Chave", "").encode(), CHAVE.encode()) if REMOTO else self.deste_pc()):
                    return self.responder({"erro": "não encontrado"}, 404)
            if not 0 <= n <= (600_000 if self.path == "/sala/foto" else 2000):
                return self.responder({"erro": "pedido grande demais"}, 413)
            d = json.loads(self.rfile.read(n) or b"{}")
            with trava:
                resposta, codigo = self.sala_anfitria(d) if anfitria else self.sala_convidado(d)
        except (ValueError, KeyError, TypeError, AttributeError, OSError):
            resposta, codigo = {"erro": "pedido inválido"}, 400
        return self.responder(resposta, codigo)

    def sala_anfitria(self, d):
        if self.path == "/sala/abrir":
            sala["codigo"] = sala["codigo"] or secrets.token_urlsafe(8)
            base = [f"http://{ip}:{PORTA}" for ip in ips_da_rede()] if REDE else [f"http://localhost:{PORTA}"]
            return {"codigo": sala["codigo"], "rede": REDE, "links": [f"{b}/#sala={sala['codigo']}" for b in base]}, 200
        if self.path == "/sala/fechar":
            sala.update(codigo="", foto=None, jogadores={}, acoes=[])
            return {"ok": True}, 200
        if self.path == "/sala/foto":
            sala["foto"] = d["foto"]
            return {"ok": True}, 200
        acoes, sala["acoes"] = sala["acoes"], []
        agora = time.time()
        return {"aberta": bool(sala["codigo"]), "acoes": acoes, "jogadores": [
            {"j": x["j"], "pais": x["pais"], "ha": agora - x["visto"]} for x in sala["jogadores"].values()]}, 200

    def sala_convidado(self, d):
        if not sala["codigo"] or not hmac.compare_digest(str(d.get("codigo", "")).encode(), sala["codigo"].encode()):
            return {"erro": "sala não encontrada: peça um link novo"}, 403
        token = str(d.get("token", ""))
        eu = sala["jogadores"].get(token)
        if self.path == "/sala/entrar":
            if eu is None:
                agora = time.time()
                for k, x in list(sala["jogadores"].items()):
                    if agora - x["visto"] > 120:  # quem sumiu libera a colônia
                        del sala["jogadores"][k]
                livres = [j for j in (1, 2) if j not in [x["j"] for x in sala["jogadores"].values()]]
                if not livres:
                    return {"erro": "a sala está cheia (anfitrião + 2 amigos)"}, 409
                token = secrets.token_urlsafe(16)
                eu = sala["jogadores"][token] = {"j": livres[0]}
            eu.update(pais=limpar_pais(d.get("pais")), visto=time.time())
            return {"token": token, "j": eu["j"]}, 200
        if eu is None:
            return {"erro": "entre na sala de novo"}, 401
        eu["visto"] = time.time()
        if self.path == "/sala/ver":
            return {"j": eu["j"], "foto": sala["foto"]}, 200
        if self.path == "/sala/agir":
            a = d["acao"]
            if len(sala["acoes"]) < 40:
                sala["acoes"].append({"j": eu["j"], **{k: str(a[k])[:12] for k in ("tipo", "t", "de", "para", "item") if k in a}})
            return {"ok": True}, 200
        return {"erro": "não encontrado"}, 404

    def responder(self, obj, codigo=200):
        corpo = json.dumps(obj).encode()
        self.send_response(codigo)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)

    def do_GET(self):
        if self.path.split("?")[0] == "/status":
            if REDE and not self.deste_pc():
                return self.responder({"pronto": True, "cerebros": 1, "trabalhadores": 1})
            return self.responder({"pronto": piscina is not None and piscina.pronto.is_set(),
                                   "cerebros": piscina.prontos if piscina else 0,
                                   "trabalhadores": piscina.quantos if piscina else 0,
                                   "motor": piscina.motor if piscina else "",
                                   "gpus": piscina.gpus if piscina else 0,
                                   "gpus_prontas": len(piscina.gpu_prontas) if piscina else 0,
                                   "chave": REMOTO})
        return super().do_GET()

    def do_POST(self):
        if self.path.startswith("/sala/"):
            return self.rota_sala()
        rotas = ("/batalha", "/moscas", "/prova", "/treinar", "/esquecer", "/vivo/batalha", "/vivo/prova", "/vivo/moscas", "/laboratorio")
        if self.path not in rotas:
            return self.responder({"erro": "não encontrado"}, 404)
        if REMOTO:  # exposto por túnel: só quem tem a chave usa o cérebro
            if not hmac.compare_digest(self.headers.get("X-Chave", ""), CHAVE):
                return self.responder({"erro": "chave inválida: abra o endereço completo que o servidor mostrou"}, 403)
        elif not self.deste_pc():  # convidado da rede nunca chega ao cérebro, nem fingindo o Host
            return self.responder({"erro": "não encontrado"}, 404)
        if piscina is None or not piscina.pronto.is_set():
            return self.responder({"erro": "o cérebro ainda está carregando"}, 503)
        vivo = self.path.startswith("/vivo/")
        caminho = self.path[5:] if vivo else self.path
        try:
            d = json.loads(self.rfile.read(min(int(self.headers["Content-Length"]), 2000)))
            dur = max(40, min(200, int(d.get("dur", 200))))  # ms de cérebro simulados por mosca
            gpu = d.get("motor") == "gpu" and bool(piscina.gpu_prontas)
            colonia = lambda k: [0, 1, 2, 3, None][[0, 1, 2, 3, None].index(d[k])]  # None: sem memória nem prêmio
            bonus = lambda k: max(-20, min(20, int(d.get(k, 0))))  # humor e poderes: até ±20 Hz
            if caminho == "/batalha":
                pedido = ("batalha", [(HZ_ATAQUE[d["a"]] + bonus("ba"), "normal", colonia("ca"), "", dur),
                                      (HZ_DEFESA[d["d"]] + bonus("bd"), "normal", colonia("cd"), "", dur)])
            elif caminho == "/moscas":  # uma simulação por mosca: cada uma com o seu cérebro
                muitas = gpu or piscina.motor == "c"
                na, nd = max(1, min(64 if muitas else 8, int(d["a"]))), max(1, min(48 if muitas else 6, int(d["d"])))
                def modo(k):
                    x = d.get("x" + k[1])  # genes da linhagem: [ganho em milésimos, limiar em centésimos de mV]
                    if x:
                        return f"genes:{max(950, min(1050, int(x[0]))) / 1000}:{max(-50, min(50, int(x[1]))) / 100}"
                    return "gas" if d.get(k) else "normal"  # intoxicada pela arma química do jogo
                pedido = ("moscas", [(HZ_MOSCA + bonus("ba"), modo("ga"), colonia("ca"), "a", dur)] * na +
                                    [(HZ_MOSCA + bonus("bd"), modo("gd"), colonia("cd"), "d", dur)] * nd)
            elif caminho == "/laboratorio":
                hz = max(20, min(150, int(d["hz"])))
                calar = sorted({int(x) for x in d.get("calar", []) if 0 <= int(x) < 138639})[:100]
                modo = "calar:" + ",".join(map(str, calar)) if calar else "normal"
                pedido = ("lab", [(hz, modo, None, "", 200)] * max(1, min(24, int(d.get("vezes", 12)))))
            elif caminho == "/treinar":
                pedido = ("treinar", [(70, "normal", colonia("c"), "", dur)])
            elif caminho == "/esquecer":
                pedido = ("esquecer", [])
            else:  # mesma força nos dois: cérebro normal contra um controle
                if d["modo"] not in MODOS:
                    raise ValueError
                pedido = ("prova", [(90, "normal", None, "", dur), (90, d["modo"], None, "", dur)])
        except (ValueError, KeyError, TypeError):
            return self.responder({"erro": "pedido inválido"}, 400)
        tipo, lados = pedido
        if not vivo:
            try:
                return self.responder(piscina.atender(tipo, lados, gpu=gpu))
            except Exception as e:
                return self.responder({"erro": str(e)}, 500)
        # transmissão: uma linha de JSON por pedaço simulado, até a linha com "fim"
        self.send_response(200)
        self.send_header("Content-Type", "application/x-ndjson")
        self.end_headers()
        saida = queue.Queue()

        def trabalho():
            try:
                saida.put({"fim": piscina.atender(tipo, lados, saida, gpu)})
            except Exception as e:
                saida.put({"erro": str(e)})
        threading.Thread(target=trabalho, daemon=True).start()
        try:
            while True:
                m = saida.get()
                self.wfile.write((json.dumps(m) + "\n").encode()); self.wfile.flush()
                if "fim" in m or "erro" in m:
                    break
        except OSError:  # a página fechou no meio: as moscas terminam sozinhas
            pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")  # o navegador confere se o arquivo mudou antes de reaproveitar
        super().end_headers()

    def log_message(self, *args):
        pass


def main():
    global piscina
    dados = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "repo")
    if not os.environ.get("ENXAME_FALSO") and not os.path.exists(os.path.join(dados, "Connectivity_783.parquet")):
        sys.exit(f"não achei os dados do cérebro em {dados}. Rode  python iniciar.py  (ele baixa) ou veja o README.")
    web = os.path.join(os.path.dirname(os.path.abspath(__file__)), "web")
    padrao = max(1, min(3, (os.cpu_count() or 2) // 2))  # motor em C: cada cérebro a mais custa pouca memória
    quantos = int(sys.argv[2]) if len(sys.argv) > 2 else int(os.environ.get("ENXAME_TRABALHADORES", padrao))
    ThreadingHTTPServer.request_queue_size = 128  # a página pede dezenas de arquivos de uma vez (o padrão é 5)
    servidor = ThreadingHTTPServer(("0.0.0.0" if REDE else "127.0.0.1", PORTA), partial(Pagina, directory=web))
    threading.Thread(target=servidor.serve_forever, daemon=True).start()
    print(f"jogo em http://127.0.0.1:{PORTA} ({quantos} cérebro(s) sendo montado(s)...)", flush=True)
    if REDE:
        print("REDE LIGADA: amigos na mesma rede entram pelo link que o botão 'País e amigos' mostra.", flush=True)
    if REMOTO:
        print(f"CHAVE: {CHAVE}   (abra o endereço do túnel seguido de /?chave={CHAVE})", flush=True)
    gpus = 0
    try:  # com o acelerador do Kaggle ligado aparecem as placas; sem ele, só a CPU
        import torch
        gpus = torch.cuda.device_count()
    except Exception:
        pass
    if os.environ.get("ENXAME_FALSO"):
        gpus = int(os.environ.get("ENXAME_GPUS", 0))
    print(f"placas de vídeo: {gpus}", flush=True)
    piscina = Piscina(dados, quantos, gpus)
    while True:
        time.sleep(3600)


if __name__ == "__main__":
    main()
