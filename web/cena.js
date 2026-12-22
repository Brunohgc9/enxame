/* Tudo que se move: moscas voando no mapa, o painel do duelo e os sons. */
const VEL = () => +document.getElementById("vel").value;

const Som = (() => {
  let ctx, zum;
  const ligado = () => document.getElementById("som").checked;
  const abrir = () => {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
  };
  function nota(freq, dur, tipo = "sine", vol = .05) {
    if (!ligado()) return;
    abrir();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tipo; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur);
  }
  return {
    ping: () => nota(700 + Math.random() * 300, .1),
    baque: () => nota(80, .4, "triangle", .12),
    zumbir(ligar) {
      if (!ligar || !ligado()) { if (zum) { zum.stop(); zum = null; } return; }
      if (zum) return;
      abrir();
      const o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
      o.type = "sawtooth"; o.frequency.value = 190; g.gain.value = .012;
      l.frequency.value = 38; lg.gain.value = .008; l.connect(lg).connect(g.gain);
      o.connect(g).connect(ctx.destination); o.start(); l.start();
      zum = { stop() { try { o.stop(); l.stop(); } catch (e) { /* já parou */ } } };
    },
  };
})();

const Cena = (() => {
  const NSV = "http://www.w3.org/2000/svg";
  const el = (tag, at, pai) => { const e = document.createElementNS(NSV, tag); for (const k in at) e.setAttribute(k, at[k]); pai && pai.append(e); return e; };
  let camada, enxames = {}, sprites = [], ondas = [];

  function iniciar(mapa) {
    camada = el("g", { "pointer-events": "none" }, mapa);
    for (const t in MAPA) {  // enxame de enfeite: uma mosquinha por mosca (até 10) rodando em volta do número
      const g = el("g", {}, camada);
      const pts = Array.from({ length: 10 }, (_, k) => ({
        e: el("circle", { r: 1.9, fill: "#fff", opacity: .9 }, g), ang: Math.random() * 6.3,
        raio: 15 + Math.random() * 8, vel: (Math.random() < .5 ? -1 : 1) * (1.2 + Math.random() * 1.2), k }));
      enxames[t] = pts;
    }
    requestAnimationFrame(quadro);
  }

  function sprite(cor, x, y) {
    const g = el("g", {}, camada);
    el("ellipse", { rx: 6, ry: 3.8, fill: cor, stroke: "#fff", "stroke-width": 1 }, g);
    el("circle", { cx: 6, r: 3, fill: cor, stroke: "#fff", "stroke-width": 1 }, g);
    const asas = [el("ellipse", { cx: -1, cy: -4.5, rx: 5, ry: 2.4, fill: "#dff", opacity: .75 }, g),
                  el("ellipse", { cx: -1, cy: 4.5, rx: 5, ry: 2.4, fill: "#dff", opacity: .75 }, g)];
    const s = { g, asas, x, y, ang: 0, modo: "parado", cor, op: 1 };
    sprites.push(s);
    return s;
  }
  function ir(s, x, y, dur, depois, arco = 40) {
    Object.assign(s, { modo: "ir", de: [s.x, s.y], para: [x, y], dur, t0: performance.now(), depois, arco });
  }
  function orbitar(s, cx, cy, raio, vel) { Object.assign(s, { modo: "orbita", cx, cy, raio, vel, fase: Math.random() * 6.3 }); }

  function quadro(agora) {
    const seg = agora / 1000;
    for (const t in enxames) {
      const n = Math.min(10, E ? E.moscas[t] : 0), cx = MAPA[t].x, cy = MAPA[t].y, ocupa = E && E.dono[t] === 0 && t === sel;
      for (const p of enxames[t]) {
        if (p.k >= n) { p.e.setAttribute("display", "none"); continue; }
        const a = p.ang + seg * p.vel * (ocupa ? 2.5 : 1);
        p.e.setAttribute("display", "");
        p.e.setAttribute("cx", cx + Math.cos(a) * p.raio);
        p.e.setAttribute("cy", cy + Math.sin(a * 1.3) * p.raio * .75);
        p.e.setAttribute("fill", JOG[E.dono[t]].cor);
      }
    }
    for (const s of sprites) {
      if (s.modo === "ir") {
        const k = Math.min(1, (agora - s.t0) / s.dur), e = k * k * (3 - 2 * k);
        const nx = s.de[0] + (s.para[0] - s.de[0]) * e, ny = s.de[1] + (s.para[1] - s.de[1]) * e - Math.sin(Math.PI * e) * s.arco;
        s.ang = Math.atan2(ny - s.y, nx - s.x) * 180 / Math.PI;
        s.x = nx; s.y = ny;
        if (k >= 1) { s.modo = "parado"; s.depois && s.depois(); }
      } else if (s.modo === "orbita") {
        const a = s.fase + seg * s.vel;
        const nx = s.cx + Math.cos(a) * s.raio, ny = s.cy + Math.sin(a) * s.raio * .7;
        s.ang = Math.atan2(ny - s.y, nx - s.x) * 180 / Math.PI; s.x = nx; s.y = ny;
      } else if (s.modo === "cair") {
        const k = Math.min(1, (agora - s.t0) / 900);
        s.y += 1.2; s.ang += 14; s.op = 1 - k;
      }
      s.g.setAttribute("transform", `translate(${s.x},${s.y}) rotate(${s.ang})`);
      s.g.setAttribute("opacity", s.op);
      const bate = Math.sin(agora / 25) > 0 ? 1 : .35;
      s.asas.forEach(a => a.setAttribute("ry", 2.4 * bate));
    }
    for (const o of ondas.slice()) {
      const k = (agora - o.t0) / 600;
      if (k >= 1) { o.e.remove(); ondas.splice(ondas.indexOf(o), 1); continue; }
      o.e.setAttribute("r", Math.max(0, 8 + 34 * k)); o.e.setAttribute("opacity", 1 - k);
    }
    requestAnimationFrame(quadro);
  }
  const pausa = ms => new Promise(r => setTimeout(r, ms));
  const mais = (x, y, texto, cor) => {
    const t = el("text", { x, y, fill: cor, "font-size": 22, "font-weight": 700, stroke: "#000", "stroke-width": .6, "text-anchor": "middle" }, camada);
    t.textContent = texto;
    let k = 0;
    const id = setInterval(() => { t.setAttribute("y", y - ++k * 1.2); t.setAttribute("opacity", 1 - k / 40); if (k > 40) { clearInterval(id); t.remove(); } }, 25);
  };

  /* A batalha: as atacantes voam até o alvo e rodeiam as defensoras enquanto o cérebro decide. */
  function lutar(de, para, nA, nD, corA, corD) {
    const a = MAPA[de], d = MAPA[para], v = VEL();
    const ataque = Array.from({ length: nA }, () => sprite(corA, a.x + Math.random() * 10 - 5, a.y + Math.random() * 10 - 5));
    const defesa = Array.from({ length: nD }, () => sprite(corD, d.x, d.y));
    defesa.forEach((s, k) => orbitar(s, d.x, d.y, 12, 2.2 * (k ? -1 : 1)));
    Som.zumbir(true);
    const chegou = Promise.all(ataque.map((s, k) => new Promise(ok => {
      const ang = k / nA * 6.28;
      ir(s, d.x + Math.cos(ang) * 26, d.y + Math.sin(ang) * 18, (1100 + k * 150) / v, () => { orbitar(s, d.x, d.y, 26, -2.6); ok(); });
    }))).then(() => { ondas.push({ e: el("circle", { cx: d.x, cy: d.y, fill: "none", stroke: "#fff", "stroke-width": 3 }, camada), t0: performance.now() }); });
    return {
      chegou,
      async encerrar(atacanteVence, perda, conquistou) {
        const perdedoras = (atacanteVence ? defesa : ataque).slice(0, perda);
        Som.zumbir(false); Som.baque();
        for (const s of perdedoras) { s.modo = "cair"; s.t0 = performance.now(); mais(s.x, s.y - 8, "−1", "#ff6b6b"); }
        await pausa(900 / v);
        const vivas = [...ataque, ...defesa].filter(s => !perdedoras.includes(s));
        for (const s of vivas) {
          if (ataque.includes(s)) ir(s, conquistou ? d.x : a.x, conquistou ? d.y : a.y, 800 / v, null, 20);
        }
        if (conquistou) mais(d.x, d.y - 20, "CONQUISTA!", corA);
        await pausa(900 / v);
        for (const s of [...ataque, ...defesa]) { s.g.remove(); sprites.splice(sprites.indexOf(s), 1); }
      },
      abortar() { Som.zumbir(false); for (const s of [...ataque, ...defesa]) { s.g.remove(); const k = sprites.indexOf(s); if (k >= 0) sprites.splice(k, 1); } },
    };
  }
  const aviso = (t, texto, cor) => { Som.baque(); mais(MAPA[t].x, MAPA[t].y - 24, texto, cor); ondas.push({ e: el("circle", { cx: MAPA[t].x, cy: MAPA[t].y, fill: "none", stroke: cor, "stroke-width": 4 }, camada), t0: performance.now() }); };
  /* Bombardeio: o caça voa do território de origem até o alvo, larga a bomba e explode. */
  function bombardear(de, para, cor, vitimas, abatido) {
    const a = MAPA[de], b = MAPA[para], dur = 1100 / VEL();
    const g = el("g", {}, camada);
    el("text", { "font-size": 26, "text-anchor": "middle", "dominant-baseline": "central" }, g).textContent = "✈️";
    const t0 = performance.now();
    return new Promise(fim => {
      const id = setInterval(() => {
        const k = Math.min(1, (performance.now() - t0) / dur);
        const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * 50;
        g.setAttribute("transform", `translate(${x},${y}) rotate(${Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI})`);
        if (k < 1) return;
        clearInterval(id);
        // a bomba cai e explode
        const bomba = el("circle", { cx: b.x, cy: b.y - 40, r: 5, fill: "#222", stroke: cor, "stroke-width": 2 }, camada);
        let q = 0;
        const cai = setInterval(() => {
          bomba.setAttribute("cy", b.y - 40 + ++q * 5);
          if (q < 8) return;
          clearInterval(cai); bomba.remove(); Som.baque();
          for (const [r, c] of [[1, "#ff7a1a"], [1.6, "#ffd21a"], [2.2, "#fff"]])
            ondas.push({ e: el("circle", { cx: b.x, cy: b.y, fill: c, "fill-opacity": .25, stroke: c, "stroke-width": 3 }, camada), t0: performance.now() + (r - 1) * 120 });
          mais(b.x, b.y - 16, vitimas ? `−${vitimas}` : "sem alvo", "#ff7a1a");
          if (abatido) setTimeout(() => mais(a.x, a.y - 22, "caça abatido!", "#ff4d4d"), 500);
          // o caça volta (ou cai)
          g.setAttribute("opacity", abatido ? .4 : 1);
          setTimeout(() => { g.remove(); fim(); }, 650 / VEL() + 250);
        }, 30);
      }, 25);
    });
  }
  /* Míssil nuclear (modo Apocalipse): voa em arco, clarão branco e ondas de choque. */
  function nuclear(de, para, cor) {
    const a = MAPA[de], b = MAPA[para], dur = 1600 / VEL(), t0 = performance.now();
    const g = el("g", {}, camada);
    el("text", { "font-size": 26, "text-anchor": "middle", "dominant-baseline": "central" }, g).textContent = "🚀";
    return new Promise(fim => {
      const id = setInterval(() => {
        const k = Math.min(1, (performance.now() - t0) / dur);
        const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * 90;
        g.setAttribute("transform", `translate(${x},${y}) rotate(${Math.atan2(b.y - a.y - 90 * Math.cos(k * Math.PI), b.x - a.x) * 180 / Math.PI})`);
        if (k < 1) return;
        clearInterval(id); g.remove();
        Som.baque(); setTimeout(Som.baque, 150); setTimeout(Som.baque, 320);
        const clarao = el("rect", { x: 0, y: 0, width: 1440, height: 572, fill: "#fff", opacity: .9 }, camada);
        let q = 0;
        const fade = setInterval(() => { clarao.setAttribute("opacity", Math.max(0, .9 - ++q * .06)); if (q > 15) { clearInterval(fade); clarao.remove(); } }, 30);
        for (const [r, c] of [[1, "#fff"], [1.5, "#ffd21a"], [2, "#ff7a1a"], [2.6, "#ff3b1a"]])
          ondas.push({ e: el("circle", { cx: b.x, cy: b.y, fill: c, "fill-opacity": .3, stroke: c, "stroke-width": 5 }, camada), t0: performance.now() + (r - 1) * 220 });
        mais(b.x, b.y - 20, "☢ BOOM", "#ffd21a");
        setTimeout(() => mais(b.x, b.y + 30, "RADIOATIVO", "#9dff4a"), 500);
        setTimeout(fim, 900 / VEL() + 400);
      }, 25);
    });
  }
  return { iniciar, lutar, aviso, bombardear, nuclear };
})();

/* ---------- painel do duelo: duas moscas, o placar e os grafos ---------- */
const Duelo = (() => {
  const lados = [0, 1].map(k => ({ raiz: document.getElementById("d" + k), canvas: document.getElementById("g" + k) }));
  const narra = document.getElementById("narra");
  let dados = null, T = 0, andando = false, ultimo = 0, ao_fim = null, final = "";
  lados.forEach((l, k) => Grafo.ligar(l.canvas, () => dados && dados[k].grafo));

  function mosca(cor) {
    return `<svg viewBox="0 0 100 100" class="mosca">
      <path d="M40 22 L30 4 M60 22 L70 4" stroke="#3a2a22" stroke-width="3" fill="none"/>
      <ellipse cx="50" cy="44" rx="30" ry="25" fill="${cor}" stroke="#fff" stroke-width="2"/>
      <ellipse cx="33" cy="40" rx="11" ry="14" fill="#c93b2d"/><ellipse cx="67" cy="40" rx="11" ry="14" fill="#c93b2d"/>
      <ellipse cx="30" cy="36" rx="3" ry="4" fill="#fff" opacity=".6"/><ellipse cx="64" cy="36" rx="3" ry="4" fill="#fff" opacity=".6"/>
      <rect class="tromba" x="45" y="62" width="10" height="8" rx="5" fill="#e8c468" stroke="#7a5a1a" stroke-width="1.5"/></svg>`;
  }

  function preparar(k, rot, d) {
    const l = lados[k];
    l.raiz.querySelector(".cabeca").innerHTML = `<div class="nome" style="color:${rot.cor}">${rot.titulo}</div>
      <div class="sub">${rot.sub}</div>${mosca(rot.cor)}<div class="placar">0</div><div class="sub">esticadas de tromba</div>`;
    l.tromba = l.raiz.querySelector(".tromba"); l.placar = l.raiz.querySelector(".placar");
    l.rot = rot; l.d = d; l.n = 0;
  }

  function quadro(agora) {
    if (andando) {
      T = Math.min(200, T + (agora - ultimo) * 200 / (4200 / VEL()));
      if (T >= 200) { andando = false; narra.textContent = final; if (ao_fim) { ao_fim(); ao_fim = null; } }
    }
    ultimo = agora;
    if (dados) {
      lados.forEach((l, k) => {
        const mt = l.d.mn9t, n = mt.filter(x => x <= T).length, ult = mt.filter(x => x <= T).pop();
        if (n > l.n) Som.ping();
        l.n = n; l.placar.textContent = n;
        const ext = ult === undefined ? 0 : Math.exp(-(T - ult) / 30);
        l.tromba.setAttribute("height", 8 + 36 * ext);
        l.tromba.setAttribute("fill", ext > .3 ? "#ffd21a" : "#e8c468");
        Grafo.desenhar(l.canvas, l.d.grafo, T, l.rot.cor);
      });
      if (andando) {
        const primeira = Math.min(...dados.map(d => d.mn9t[0] ?? 999));
        const nos = dados[0].grafo ? dados[0].grafo.nos.filter(n => n.t <= T).length : 0;
        narra.textContent = T < 25 ? "① A língua tocou o açúcar: os neurônios do gosto (azuis) disparam."
          : T < primeira ? `② O sinal corre de neurônio em neurônio pelas conexões. Já são ${nos} participando.`
          : "③ O sinal chegou ao neurônio da tromba (amarelo)! Cada esticada vale 1 ponto.";
      }
    }
    requestAnimationFrame(quadro);
  }
  requestAnimationFrame(quadro);

  return {
    /* dados: lados vindos do servidor; resolve quando o replay termina */
    mostrar(d, rotulos, resultado) {
      dados = d; final = resultado || ""; T = 0; andando = true; ultimo = performance.now();
      d.forEach((x, k) => preparar(k, rotulos[k], x));
      return new Promise(ok => {
        ao_fim = ok;
        setTimeout(() => { if (ao_fim === ok) { ao_fim(); ao_fim = null; } }, 6000 / VEL() + 1500);  // aba escondida não anima
      });
    },
    repetir() { if (dados) { T = 0; andando = true; ultimo = performance.now(); } },
    texto(t) { narra.textContent = t; },
  };
})();
