/* Site publicado: não há servidor, então o cérebro roda no próprio navegador (cerebro-worker.js).
   Este arquivo entra antes do jogo e responde, no lugar do servidor, aos mesmos pedidos e no mesmo formato.
   Enquanto o cérebro baixa (ou se o aparelho não der conta), as batalhas usam as medições gravadas. */
(() => {
  "use strict";
  if (!(location.hostname.endsWith(".github.io") || new URLSearchParams(location.search).has("site"))) return;
  const original = window.fetch.bind(window), trabalhadores = [], livres = [], esperando = [], pendentes = new Map();
  const fraco = (navigator.deviceMemory || 8) < 4;
  const quantos = /Mobi|Android/i.test(navigator.userAgent) ? 1 : Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) >> 1));
  let pronto = false, falhou = fraco, serie = 0;

  function avisar(texto) {
    if (!document.body) return addEventListener("DOMContentLoaded", () => avisar(texto));
    let a = document.getElementById("avisoSite");
    if (!a) {
      const estilo = document.createElement("style");
      estilo.textContent = "#btnSala{display:none!important}#avisoSite{position:fixed;left:8px;bottom:8px;z-index:40;max-width:min(360px,70vw);background:#14100acc;color:#eef2ea;padding:4px 10px;border-radius:8px;font:12px/1.4 system-ui}";
      document.head.append(estilo);
      a = document.createElement("div"); a.id = "avisoSite"; document.body.append(a);
    }
    a.textContent = texto;
  }
  // as batalhas sorteadas ligam e desligam conforme o cérebro fica disponível
  function rapida(sim) {
    window.SEM_CEREBRO = sim && falhou;
    const caixa = document.getElementById("rapida");
    if (caixa) caixa.checked = sim;
    else addEventListener("DOMContentLoaded", () => rapida(!pronto));
  }

  async function baixar(nome, aoLer) {
    const url = "cerebro/" + nome;
    const cofre = await window.caches?.open("enxame-cerebro-1").catch(() => null);
    let r = cofre && await cofre.match(url);
    if (!r) {
      r = await original(url);
      if (!r.ok) throw new Error(nome + ": " + r.status);
      if (cofre) await cofre.put(url, r.clone()).catch(() => {});
    }
    let bytes = new Uint8Array(await r.arrayBuffer());
    aoLer();
    if (bytes[0] === 0x1f && bytes[1] === 0x8b)
      bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
    return bytes.buffer;
  }

  async function ligar() {
    if (falhou) { avisar("Aparelho com pouca memória: batalhas sorteadas de medições gravadas do cérebro."); return; }
    try {
      let feitos = 0;
      const passo = () => avisar(`Baixando o cérebro da mosca (39 MB, só na primeira vez)… ${++feitos}/4. Enquanto isso, batalhas gravadas.`);
      avisar("Baixando o cérebro da mosca (39 MB, só na primeira vez)…");
      const info = await (await original("cerebro/info.json")).json();
      const [ini, dest, peso, nomes] = await Promise.all(["ini.bin.gz", "dest.bin.gz", "peso.bin.gz", "nomes.json.gz"].map(f => baixar(f, passo)));
      const dados = { n: info.n, mn9: info.mn9, acucar: info.acucar, ini: new Uint32Array(ini), alvo: new Int32Array(dest), qtd: new Int16Array(peso),
        nomes: JSON.parse(new TextDecoder().decode(nomes)) };
      for (let i = 0; i < dados.n; i++) for (let k = dados.ini[i] + 1; k < dados.ini[i + 1]; k++) dados.alvo[k] += dados.alvo[k - 1];
      for (let k = 0; k < quantos; k++) {
        const w = new Worker("cerebro-worker.js");
        await new Promise((ok, erro) => { w.onmessage = ok; w.onerror = erro; w.postMessage({ montar: dados }); });
        w.onmessage = e => receber(w, e.data);
        trabalhadores.push(w); livres.push(w); despachar();
        if (!pronto) { pronto = true; rapida(false); }
        avisar(`Cérebro ao vivo no seu navegador: ${trabalhadores.length} × 138.639 neurônios. Aprendizado e sala com amigos só no jogo local.`);
      }
    } catch (e) {
      console.warn("cérebro no navegador:", e);
      if (!pronto) { falhou = true; rapida(true); avisar("Não deu para carregar o cérebro aqui: batalhas sorteadas de medições gravadas."); }
    }
  }

  function despachar() {
    while (livres.length && esperando.length) {
      const w = livres.pop(), p = esperando.shift();
      pendentes.set(p.id, p);
      const { aoPedaco, ok, erro, ...dados } = p;
      w.postMessage(dados);
    }
  }
  function receber(w, m) {
    const p = pendentes.get(m.id);
    if (!p) return;
    if (m.pedaco) return p.aoPedaco?.(m.pedaco);
    pendentes.delete(m.id); livres.push(w);
    m.erro ? p.erro(new Error(m.erro)) : p.ok(m);
    despachar();
  }
  const mosca = dados => new Promise((ok, erro) => { esperando.push({ ...dados, id: ++serie, ok, erro }); despachar(); });

  const ATAQUE = { 1: 60, 2: 70, 3: 90 }, DEFESA = { 1: 60, 2: 85 };
  const entre = (x, a, b) => Math.max(a, Math.min(b, Math.trunc(+x || 0)));
  // as mesmas regras do servidor.py para montar cada lado
  function lados(rota, d) {
    const bonus = k => entre(d[k], -20, 20), dur = entre(d.dur ?? 200, 40, 200);
    const l = (hz, modo, marca) => ({ hz, modo, marca, dur });
    if (rota === "batalha") return [l(ATAQUE[d.a] + bonus("ba"), "normal", "a"), l(DEFESA[d.d] + bonus("bd"), "normal", "d")];
    if (rota === "moscas") {
      const modo = k => d["x" + k[1]] ? `genes:${entre(d["x" + k[1]][0], 950, 1050) / 1000}:${entre(d["x" + k[1]][1], -50, 50) / 100}` : d[k] ? "gas" : "normal";
      return [...Array(entre(d.a, 1, 8))].map(() => l(60 + bonus("ba"), modo("ga"), "a"))
        .concat([...Array(entre(d.d, 1, 6))].map(() => l(60 + bonus("bd"), modo("gd"), "d")));
    }
    if (rota === "laboratorio") {
      const calar = (d.calar || []).slice(0, 100).map(Number);
      return [...Array(entre(d.vezes || 12, 1, 24))].map(() => ({ hz: entre(d.hz, 20, 150), modo: calar.length ? "calar:" + calar.join(",") : "normal", marca: "a", dur: 200 }));
    }
    if (rota === "treinar") return [l(70, "normal", "a")];
    return [l(90, "normal", "a"), l(90, d.modo, "d")];
  }

  async function atender(rota, d, envia) {
    const todos = lados(rota, d), lab = rota === "laboratorio";
    envia?.({ hz: todos.map(x => x.hz), lado: todos.map(x => x.marca) });
    let disparos = [];
    const feitos = await Promise.all(todos.map(async (x, k) => {
      const r = await mosca({ hz: x.hz, modo: x.modo, dur: x.dur, visivel: !lab || k === 0, vivo: !!envia,
        aoPedaco: p => envia?.({ k, ...p }) });
      disparos[k] = r.disparos;
      envia?.({ k, grafo: r.lado.grafo, mn9: r.lado.mn9 });
      return r.lado;
    }));
    if (lab) return { mn9: feitos.map(x => x.mn9), grafo: feitos[0].grafo, disparos, motor: "navegador" };
    const soma = m => feitos.reduce((s, x, k) => s + (todos[k].marca === m ? x.mn9 : 0), 0);
    const r = { lados: feitos, a: feitos[0].mn9, memoria: [0, 1, 2, 3].map(() => ({ premios: 0, conexoes: 0 })), motor: "navegador" };
    if (rota === "moscas") { r.a = soma("a"); r.d = soma("d"); r.marca = todos.map(x => x.marca); }
    else if (rota !== "treinar") r.d = feitos[1].mn9;
    return r;
  }

  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
  window.fetch = async (alvo, opcoes) => {
    const rota = String(alvo).replace(/^\//, "").split("?")[0];
    if (rota === "status") return json({ pronto, cerebros: trabalhadores.length, trabalhadores: trabalhadores.length || quantos, motor: "navegador", gpus: 0, gpus_prontas: 0, chave: false });
    if (rota === "esquecer") return json({ ok: true });
    if (rota.startsWith("sala/")) return json({ erro: "salas só no jogo local" }, 404);
    if (!/^(vivo\/)?(batalha|moscas|prova|treinar|laboratorio)$/.test(rota)) return original(alvo, opcoes);
    if (!pronto) return json({ erro: "o cérebro ainda está carregando" }, 503);
    const d = JSON.parse(opcoes.body), nome = rota.replace("vivo/", "");
    if (rota === nome) return atender(nome, d).then(json, e => json({ erro: e.message }, 500));
    const codigo = new TextEncoder();
    return new Response(new ReadableStream({
      async start(c) {
        const envia = m => c.enqueue(codigo.encode(JSON.stringify(m) + "\n"));
        try { envia({ fim: await atender(nome, d, envia) }); } catch (e) { envia({ erro: e.message }); }
        c.close();
      },
    }), { headers: { "Content-Type": "application/x-ndjson" } });
  };

  rapida(true);
  ligar();
})();
