// O planeta: um globo com os 36 territórios pintados pela cor de quem manda, e a guerra por cima.
"use strict";
const Planeta = (() => {
  const R = 4.2;
  const POS = {};  // território -> [lon, lat]
  for (const [t, m] of Object.entries(MAPA)) POS[t] = [m.x / 4 - 180, 85 - m.y / 4];
  let E, raiz, globo, efeitos, tela, ctx, textura, mundo = null, assinatura = "", voos = [], malhas = {}, tocar = () => {};
  const caminhos = {};

  const ponto = (lon, lat, r = R) => {
    const l = lon * Math.PI / 180, f = lat * Math.PI / 180;
    return [r * Math.cos(f) * Math.sin(l), r * Math.sin(f), r * Math.cos(f) * Math.cos(l)];
  };

  function esfera(a = 72, b = 36) {
    const g = { p: [], n: [], u: [], i: [] };
    for (let y = 0; y <= b; y++) for (let x = 0; x <= a; x++) {
      const n = ponto(x / a * 360 - 180, 90 - y / b * 180, 1);
      g.n.push(...n); g.p.push(n[0] * R, n[1] * R, n[2] * R); g.u.push(x / a, y / b);
    }
    for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) {
      const i = y * (a + 1) + x; g.i.push(i, i + a + 1, i + 1, i + 1, i + a + 1, i + a + 2);
    }
    return g;
  }

  function iniciar(motor, som) {
    E = motor; tocar = som;
    raiz = new No(); globo = raiz.add(new No()); efeitos = raiz.add(new No());
    tela = document.createElement("canvas"); tela.width = 2048; tela.height = 1024; ctx = tela.getContext("2d");
    for (const [t, m] of Object.entries(MAPA)) caminhos[t] = new Path2D(m.d);
    const gl = E.gl;
    textura = gl.createTexture();
    const bola = globo.add(new No(E.malha(esfera())));
    bola.tex = textura; bola.luz = .75; bola.semSombra = true;
    malhas = { ponto: E.malha(Formas.esfera(.5, 8, 6)), aro: E.malha(Formas.aro(1, .12)), caixa: E.malha(Formas.caixa()) };
    return raiz;
  }

  // repinta o mapa só quando o dono ou a cor de algum território muda
  function atualizar(m) {
    mundo = m;
    const nova = JSON.stringify([m.donos, m.radio, m.marcas, m.paises.map(p => p.cor)]);
    if (nova === assinatura) return;
    assinatura = nova;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#1d3a5c"; ctx.fillRect(0, 0, 2048, 1024);
    // o mapa vem em pixels de (lon+180)*4 e (85-lat)*4
    ctx.setTransform(2048 / 1440, 0, 0, 1024 / 720, 0, 20 * 1024 / 720);
    ctx.lineWidth = 1.2; ctx.strokeStyle = "#f2ecdd"; ctx.lineJoin = "round";
    for (const [t, cam] of Object.entries(caminhos)) {
      const p = m.paises[m.donos[t]];
      ctx.fillStyle = p ? p.cor : "#8d8a7c";
      ctx.fill(cam);
      if (m.radio[t]) { ctx.fillStyle = "rgba(150,255,60,.6)"; ctx.fill(cam); }
      const marca = m.marcas[t];
      if (marca) { ctx.fillStyle = marca === "pode" ? "rgba(255,210,26,.28)" : "rgba(255,255,255,.45)"; ctx.fill(cam); }
    }
    // contorno só entre pontos próximos, para não riscar o mapa de ponta a ponta
    ctx.beginPath();
    for (const t of Object.keys(caminhos)) for (const anel of MAPA[t].d.split("Z")) {
      let antes = null;
      for (const par of anel.replace("M", "").trim().split(" ")) {
        const [x, y] = par.split(",").map(Number);
        if (antes && Math.hypot(x - antes[0], y - antes[1]) < 12) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        antes = [x, y];
      }
    }
    ctx.stroke();
    for (const [t, marca] of Object.entries(m.marcas)) {
      ctx.lineWidth = marca === "pode" ? 3 : 5; ctx.strokeStyle = marca === "pode" ? "#ffd21a" : marca === "alvo" ? "#ff2a1a" : "#ffffff";
      ctx.stroke(caminhos[t]);
    }
    const gl = E.gl;
    gl.bindTexture(gl.TEXTURE_2D, textura);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tela);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    cidades();
  }

  let marcas = null;
  function cidades() {
    marcas?.tirar();
    marcas = globo.add(new No());
    for (const [t, i] of Object.entries(mundo.donos)) {
      const n = marcas.add(new No(malhas.ponto, hex("#fff4d0")));
      n.pos(...ponto(...POS[t], R + .02)); n.esc(.09); n.luz = 0; n.semSombra = true;
    }
  }

  // onde fica o letreiro de cada país: no território mais central dele
  function centro(i) {
    const meus = Object.keys(mundo.donos).filter(t => mundo.donos[t] === i);
    if (!meus.length) return null;
    const vets = meus.map(t => ponto(...POS[t], 1)), soma = [0, 1, 2].map(k => vets.reduce((s, v) => s + v[k], 0));
    let melhor = 0;
    vets.forEach((v, k) => { if (v[0] * soma[0] + v[1] * soma[1] + v[2] * soma[2] > vets[melhor][0] * soma[0] + vets[melhor][1] * soma[1] + vets[melhor][2] * soma[2]) melhor = k; });
    return { t: meus[melhor], p: ponto(...POS[meus[melhor]], R + .25), lon: POS[meus[melhor]][0], lat: POS[meus[melhor]][1] };
  }

  // um voo em arco entre dois territórios; `tipo`: "ataque", "bomba" ou "gas"
  function voar(de, para, cor, tipo = "ataque") {
    if (!POS[de] || !POS[para]) return;
    const a = ponto(...POS[de], 1), b = ponto(...POS[para], 1);
    const ang = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
    const n = tipo === "bomba" ? 1 : 7;
    for (let k = 0; k < n; k++) {
      const no = efeitos.add(new No(malhas.ponto, tipo === "bomba" ? hex("#141414") : cor));
      no.esc(tipo === "bomba" ? .34 : .13); no.luz = .2; no.semSombra = true; no.visivel = false;
      voos.push({ no, a, b, ang: ang || .001, t: -k * .09, dur: tipo === "bomba" ? 3 : 1.6, tipo, cor, ultimo: k === n - 1 });
    }
  }

  function clarao(t, tipo) {
    const p = ponto(...POS[t], R + .1), grande = tipo === "bomba";
    const cores = { bomba: "#fff0c0", gas: "#b8e03a", ataque: "#ff8a2a", bombardeio: "#ff5a2a" };
    tocar(grande ? "bomba" : "explosao");
    for (let k = 0; k < (grande ? 36 : 9); k++) {
      const no = efeitos.add(new No(malhas.ponto, hex(cores[tipo] || cores.ataque)));
      no.pos(...p); no.luz = 0; no.semSombra = true;
      const fora = grande ? 1.5 : .5, v = p.map(c => c / R * Math.random() * fora + (Math.random() - .5) * (grande ? 1.3 : .5));
      voos.push({ no, p: p.slice(), v, t: 0, dur: grande ? 3.5 : 1.1, grande, brasa: true });
    }
  }

  function passo(dt) {
    const atuais = voos; voos = [];
    voos.push(...atuais.filter(v => {
      v.t += dt;
      if (v.brasa) {
        const k = v.t / v.dur;
        if (k >= 1) { v.no.tirar(); return false; }
        for (let i = 0; i < 3; i++) v.no.p[i] = v.p[i] + v.v[i] * k;
        v.no.esc((v.grande ? .55 : .2) * (1 - k * .6)); v.no.cor[3] = .95 * (1 - k);
        return true;
      }
      if (v.t < 0) return true;
      const k = v.t / v.dur;
      if (k >= 1) {
        v.no.tirar();
        if (v.ultimo) { const alvo = Object.keys(POS).find(t => ponto(...POS[t], 1).every((c, i) => Math.abs(c - v.b[i]) < 1e-6)); if (alvo) clarao(alvo, v.tipo); }
        return false;
      }
      const s = Math.sin(v.ang), c1 = Math.sin((1 - k) * v.ang) / s, c2 = Math.sin(k * v.ang) / s, alto = R + .15 + Math.sin(k * Math.PI) * (.4 + v.ang * .5);
      v.no.visivel = true;
      v.no.pos(...[0, 1, 2].map(i => (v.a[i] * c1 + v.b[i] * c2) * alto));
      return true;
    }));
  }

  // território sob o ponto da tela (x, y em pixels CSS)
  function tocado(x, y, w, h, cam) {
    if (!mundo) return null;
    let melhor = null, dist = 46;
    for (const t of Object.keys(mundo.donos)) {
      const p = ponto(...POS[t], R);
      if (p[0] * cam.olho[0] + p[1] * cam.olho[1] + p[2] * cam.olho[2] < R * R) continue;  // está do outro lado
      const q = E.projetar(p, w, h);
      const d = q ? Math.hypot(q[0] - x, q[1] - y) : 1e9;
      if (d < dist) { dist = d; melhor = t; }
    }
    return melhor;
  }

  return { iniciar, atualizar, passo, voar, clarao, centro, tocado, POS, R, get raiz() { return raiz; } };
})();
