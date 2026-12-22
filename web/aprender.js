// Lições interativas. O neurônio segue as mesmas equações e constantes do modelo usado no jogo.
"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const V0 = -52, VTH = -45, TM = 20, TAU = 5, REF = 2.2, W = .275, DT = .1;   // mV e ms

  const neuronio = () => ({ v: V0, g: 0, pausa: 0, disparos: 0 });
  function passo(n) {
    if (n.pausa > 0) { n.pausa -= DT; return false; }
    n.v += DT * (V0 - n.v + n.g) / TM;
    n.g -= DT * n.g / TAU;
    if (n.v <= VTH) return false;
    n.v = V0; n.g = 0; n.pausa = REF; n.disparos++;
    return true;
  }

  function eixo(ctx, w, h, min, max) {
    ctx.clearRect(0, 0, w, h);
    const y = v => h - 18 - (v - min) / (max - min) * (h - 36);
    ctx.font = "13px Segoe UI, sans-serif"; ctx.lineWidth = 1;
    for (const [v, texto, cor] of [[V0, "repouso −52 mV", "#59617a"], [VTH, "limiar −45 mV", "#b3261e"]]) {
      ctx.strokeStyle = cor; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.moveTo(0, y(v)); ctx.lineTo(w, y(v)); ctx.stroke();
      ctx.fillStyle = cor === "#b3261e" ? "#ff8a80" : "#9aa3bd"; ctx.fillText(texto, 8, y(v) - 5);
    }
    ctx.setLineDash([]);
    return y;
  }
  function linha(ctx, dados, y, cor) {
    ctx.strokeStyle = cor; ctx.lineWidth = 2.5; ctx.beginPath();
    dados.forEach(([x, v, d], i) => {
      if (d) { ctx.lineTo(x, y(-38)); ctx.lineTo(x, y(v)); } else if (i) ctx.lineTo(x, y(v)); else ctx.moveTo(x, y(v));
    });
    ctx.stroke();
  }

  // ---------- 1: balde ----------
  const c1 = $("c1").getContext("2d"), n1 = neuronio(), rastro = [];
  let empurroes = 0;
  $("um").onclick = () => empurroes++;
  function licao1() {
    const hz = +$("ritmo1").value;
    $("o1").textContent = hz;
    for (let k = 0; k < 6; k++) {            // 0,6 ms de simulação por quadro: dá para ver
      let disparou = false;
      for (let i = 0; i < 2; i++) {
        if (empurroes > 0) { n1.g += 9; empurroes--; }
        else if (Math.random() < hz * DT / 1000) n1.g += 9;
        disparou = passo(n1) || disparou;
      }
      rastro.push([n1.v, disparou]);
    }
    while (rastro.length > 900) rastro.shift();
    const y = eixo(c1, 900, 260, -55, -37);
    linha(c1, rastro.map(([v, d], x) => [x, v, d]), y, "#ffd140");
    $("cont1").textContent = `Disparos até agora: ${n1.disparos}.`;
  }

  // ---------- 2: sinapse ----------
  const c2 = $("c2").getContext("2d");
  let inicio = -1e9, curva = [];
  function calcular2() {
    const n = neuronio(), sinal = $("inib").checked ? -1 : 1, q = +$("n2").value;
    curva = [];
    for (let i = 0; i <= 600; i++) {
      if (i === Math.round((5 + 1.8) / DT)) n.g += sinal * q * W;
      const d = passo(n);
      curva.push([i * 900 / 600, n.v, d]);
    }
    $("o2").textContent = q;
  }
  function licao2(agora) {
    const y = eixo(c2, 900, 240, -60, -37), ate = Math.min(curva.length, Math.round((agora - inicio) / 1500 * curva.length));
    linha(c2, curva.slice(0, Math.max(1, ate)), y, $("inib").checked ? "#5ad6ff" : "#ffd140");
    c2.fillStyle = "#e9e2cf";
    c2.fillText(curva.some(p => p[2]) && ate >= curva.length ? "O vizinho disparou." : ate >= curva.length ? "Não chegou ao limiar." : "60 milésimos de segundo, em câmera lenta", 640, 22);
  }
  $("n2").oninput = $("inib").onchange = () => { calcular2(); inicio = -1e9; };
  $("disparar").onclick = () => { calcular2(); inicio = performance.now(); };
  calcular2();

  // ---------- 3: o cérebro inteiro ----------
  const c3 = $("c3").getContext("2d"), acesos = new Map();
  let neu = null, tipos = null, desde = 0, ligado = false;
  fetch("neuronios.bin").then(r => r.arrayBuffer()).then(b => {
    const n = b.byteLength / 7;
    neu = new Int16Array(b, 0, n * 3); tipos = new Uint8Array(b, n * 6, n);
  }).catch(() => { $("aovivo").textContent = "Abra pelo servidor do jogo para ver os neurônios."; });
  function licao3(agora) {
    if (!neu) return;
    const a = Math.sin(agora / 5000) * .6, ca = Math.cos(a), sa = Math.sin(a), k = 900 * .47 / 32000;
    const xy = i => [450 + (neu[i * 3] * ca + neu[i * 3 + 2] * sa) * k, 210 - neu[i * 3 + 1] * k];
    c3.clearRect(0, 0, 900, 420);
    c3.fillStyle = "rgba(125,148,196,.4)";
    for (let i = 0; i < tipos.length; i += 5) { const [x, y] = xy(i); c3.fillRect(x, y, 1.6, 1.6); }
    for (const [i, v] of acesos) {
      v.f -= .012;
      if (v.f <= 0) { acesos.delete(i); continue; }
      const [x, y] = xy(i), mn9 = tipos[i] === 3, s = mn9 ? 14 : 4;
      c3.globalAlpha = Math.max(.2, v.f);
      c3.fillStyle = mn9 ? "#ff4a55" : v.lado === "a" ? "#ffd140" : "#5ad6ff";
      c3.fillRect(x - s / 2, y - s / 2, s, s);
    }
    c3.globalAlpha = 1;
  }
  // ---------- 4: disputa ----------
  const c4 = $("c4").getContext("2d");
  let curva4 = [], disparos4 = 0;
  function calcular4() {
    const n = neuronio(), doce = +$("doce").value, amargo = +$("amargo").value;
    let s = 7;                                  // sorteio com semente: só muda o que você muda
    const acaso = () => (s = s * 48271 % 2147483647) / 2147483647;
    curva4 = [];
    for (let i = 0; i < 10000; i++) {
      const a = acaso(), b = acaso();
      if (a < doce * DT / 1000 * 3) n.g += 4;
      if (b < amargo * DT / 1000 * 3) n.g -= 4;
      const d = passo(n);
      if (d || !(i % 4)) curva4.push([i * 900 / 2500, n.v, d]);
    }
    disparos4 = n.disparos;
    $("o4a").textContent = doce; $("o4b").textContent = amargo;
    $("cont4").textContent = `${disparos4}. O gráfico mostra o primeiro quarto de segundo.`;
    const y = eixo(c4, 900, 220, -66, -37);
    linha(c4, curva4.filter(p => p[0] <= 900), y, "#ffd140");
  }
  $("doce").oninput = $("amargo").oninput = calcular4;
  calcular4();

  (function quadro(agora = 0) {
    licao1(); licao2(agora); licao3(agora);
    requestAnimationFrame(quadro);
  })();
})();
