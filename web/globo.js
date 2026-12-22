/* O mundo em 3D: o mapa do jogo embrulhado num globo, com as moscas sobre os territórios. Dá para jogar clicando nele. */
(() => {
  const C = Campo3D;
  const estilo = document.createElement("style");
  estilo.textContent = `#globo{position:relative;background:#050a14;border-radius:8px;overflow:hidden}
    #globo canvas{width:100%;height:58vh;min-height:380px;display:block;touch-action:none;cursor:grab}
    #globo:fullscreen canvas{height:100vh}
    #globoNome{position:absolute;left:12px;top:10px;right:12px;font-weight:700;text-shadow:0 1px 4px #000;pointer-events:none}
    #globoBarra{position:absolute;left:8px;top:38px;display:flex;gap:6px}#globoBarra button{margin:0;padding:6px 10px;font-size:12px}`;
  document.head.append(estilo);
  const abaG = document.createElement("button");
  abaG.id = "abaGlobo"; abaG.textContent = "🌍 Globo 3D";
  $("abaArena").after(abaG);
  const caixa = document.createElement("div");
  caixa.id = "globo"; caixa.hidden = true;
  caixa.innerHTML = `<canvas aria-label="globo do mundo com os exércitos"></canvas><div id="globoNome">Arraste para girar, role para aproximar, clique num território para jogar.</div>
    <div id="globoBarra"><button class="sec" id="globoGira">⏸ Parar de girar</button><button class="sec" id="globoCheia">⛶ Tela cheia</button></div>`;
  $("arena").after(caixa);

  const tela = caixa.querySelector("canvas"), gl = tela.getContext("webgl", { antialias: true });
  if (!gl) { abaG.disabled = true; return; }
  function programa(vs, fs) {
    const p = gl.createProgram();
    for (const [tp, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(tp); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }
  const terra = programa(`attribute vec3 p;attribute vec2 t;uniform mat4 vp,m;varying vec2 uv;varying vec3 n;
    void main(){uv=t;n=mat3(m)*p;gl_Position=vp*m*vec4(p,1.);}`,
    `precision mediump float;uniform sampler2D img;varying vec2 uv;varying vec3 n;
    void main(){vec3 nn=normalize(n);vec3 sol=normalize(vec3(-.5,.45,.75));float d=max(dot(nn,sol),0.);
    vec3 c=texture2D(img,uv).rgb*(.45+.75*d);float borda=pow(1.-max(nn.z,0.),2.5);c+=vec3(.25,.55,1.)*borda*.7;
    float mar=step(c.r,c.b*.75);c+=vec3(1.)*pow(max(dot(reflect(-sol,nn),vec3(0.,0.,1.)),0.),24.)*mar*.35;gl_FragColor=vec4(c,1.);}`);
  const solido = programa(`attribute vec3 p,n,c;uniform mat4 vp,m;uniform mediump float luz;varying vec3 vc;
    void main(){vec3 nn=normalize(mat3(m)*n);float d=abs(dot(nn,normalize(vec3(-.5,.45,.75))));vc=c*mix(.45+.7*d,1.,luz);gl_Position=vp*m*vec4(p,1.);}`,
    `precision mediump float;varying vec3 vc;uniform float alfa;void main(){gl_FragColor=vec4(vc,alfa);}`);
  const lt = { p: gl.getAttribLocation(terra, "p"), t: gl.getAttribLocation(terra, "t"), vp: gl.getUniformLocation(terra, "vp"), m: gl.getUniformLocation(terra, "m") };
  const ls = { p: gl.getAttribLocation(solido, "p"), n: gl.getAttribLocation(solido, "n"), c: gl.getAttribLocation(solido, "c"),
    vp: gl.getUniformLocation(solido, "vp"), m: gl.getUniformLocation(solido, "m"), alfa: gl.getUniformLocation(solido, "alfa"), luz: gl.getUniformLocation(solido, "luz") };
  const buf = d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); return { b, n: d.length / 9 }; };

  /* esfera com coordenadas de textura */
  const LA = 64, LO = 96, V = [];
  const ponto = (lat, lon, r = 1) => [r * Math.cos(lat) * Math.sin(lon), r * Math.sin(lat), r * Math.cos(lat) * Math.cos(lon)];
  for (let i = 0; i < LA; i++) for (let j = 0; j < LO; j++) {
    const v = (a, b) => { const lat = Math.PI / 2 - Math.PI * a / LA, lon = -Math.PI + 2 * Math.PI * b / LO; V.push(...ponto(lat, lon), b / LO, a / LA); };
    v(i, j); v(i + 1, j); v(i + 1, j + 1); v(i, j); v(i + 1, j + 1); v(i, j + 1);
  }
  const bEsfera = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bEsfera); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW);
  const corpos = {}, corpo = cor => corpos[cor] || (corpos[cor] = buf(C.corpoMosca(cor)));
  const bolas = {}, bola = cor => bolas[cor] || (bolas[cor] = buf(C.esfera(C.rgb(cor), 8)));
  const asas = [buf(C.asa(-1)), buf(C.asa(1))], anel = buf(C.anel());
  const estrelas = (() => { const d = []; const r = C.sorteador("ceu"); for (let k = 0; k < 500; k++) { const lat = Math.asin(r() * 2 - 1), lon = r() * 6.283, p = ponto(lat, lon, 14), s = .012 + r() * .03; d.push(p[0], p[1], p[2], 0, 0, 1, 1, 1, 1, p[0] + s, p[1], p[2], 0, 0, 1, 1, 1, 1, p[0], p[1] + s, p[2], 0, 0, 1, 1, 1, 1); } return buf(d); })();

  /* ---------- textura do mapa ---------- */
  const lona = document.createElement("canvas"); lona.width = 2048; lona.height = 1024;
  const g2 = lona.getContext("2d"), caminhos = {};
  for (const t in MAPA) caminhos[t] = new Path2D(MAPA[t].d);
  const ajuste = () => g2.setTransform(2048 / 1440, 0, 0, 1024 / 720, 0, 24 * 1024 / 720);
  const textura = gl.createTexture();
  let suja = true, assinatura = "";
  function pintar() {
    const nova = Object.keys(MAPA).map(t => `${E.dono[t]}${E.radio[t] ? "r" : ""}${E.gas[t] ? "g" : ""}`).join("") + sel + alvo + JOG[0].cor;
    if (!suja && nova === assinatura) return;
    assinatura = nova; suja = false;
    g2.setTransform(1, 0, 0, 1, 0, 0);
    const mar = g2.createLinearGradient(0, 0, 0, 1024);
    mar.addColorStop(0, "#1b4a70"); mar.addColorStop(.5, "#12365a"); mar.addColorStop(1, "#1b4a70");
    g2.fillStyle = mar; g2.fillRect(0, 0, 2048, 1024);
    g2.strokeStyle = "#ffffff14"; g2.lineWidth = 1;
    for (let x = 0; x <= 2048; x += 2048 / 12) { g2.beginPath(); g2.moveTo(x, 0); g2.lineTo(x, 1024); g2.stroke(); }
    for (let y = 0; y <= 1024; y += 1024 / 6) { g2.beginPath(); g2.moveTo(0, y); g2.lineTo(2048, y); g2.stroke(); }
    g2.fillStyle = "#e8eef5"; g2.fillRect(0, 0, 2048, 22); g2.fillRect(0, 930, 2048, 94);  // calotas
    ajuste();
    for (const t in MAPA) {
      g2.fillStyle = E.radio[t] ? "#a8e000" : JOG[E.dono[t]].cor;
      g2.fill(caminhos[t]);
      if (E.gas[t]) { g2.fillStyle = "#8fd12e88"; g2.fill(caminhos[t]); }
      g2.strokeStyle = t === sel || t === alvo ? "#fff" : "#08131c";
      g2.lineWidth = t === sel || t === alvo ? 4 : 1.2; g2.stroke(caminhos[t]);
    }
    gl.bindTexture(gl.TEXTURE_2D, textura);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, lona);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }

  /* ---------- posições e efeitos ---------- */
  const geo = t => [(84 - MAPA[t].y / 4) * Math.PI / 180, (MAPA[t].x / 4 - 180) * Math.PI / 180];
  const noTerritorio = (t, r = 1.01) => ponto(...geo(t), r);
  const unit = v => { const n = Math.hypot(...v) || 1; return v.map(x => x / n); };
  const arco = (a, b, u, altura) => unit(a.map((v, k) => v * (1 - u) + b[k] * u)).map(v => v * (1.02 + Math.sin(u * Math.PI) * altura));
  let ligado = false, relogio = 0, antes = 0, giro = 0, incl = .35, dist = 3.1, girando = true, alvoGiro = null;
  let voos = [], clarões = [], batalha = null;
  const disparar = (de, para, cor, s = .014, dur = 1.1, altura = .28) => { voos.push({ a: unit(noTerritorio(de)), b: unit(noTerritorio(para)), cor, t0: relogio, s, dur, altura }); if (voos.length > 160) voos.shift(); };
  const clarao = (t, cor, tam = .2, dur = 1.6) => clarões.push({ t, cor, tam, t0: relogio, dur });
  function virarPara(t) { const [lat, lon] = geo(t); alvoGiro = [-lon, Math.max(-.9, Math.min(.9, lat))]; }

  /* base de um objeto em pé sobre o globo: y aponta para fora, z para `rumo` */
  function emPe(p, escala, frente) {
    const y = unit(p);
    let z = frente.map((v, k) => v - y[k] * (frente[0] * y[0] + frente[1] * y[1] + frente[2] * y[2]));
    z = unit(z);
    const x = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]];
    return new Float32Array([x[0] * escala, x[1] * escala, x[2] * escala, 0, y[0] * escala, y[1] * escala, y[2] * escala, 0, z[0] * escala, z[1] * escala, z[2] * escala, 0, p[0], p[1], p[2], 1]);
  }
  function malha(m, matriz, alfa = 1, luz = 0) {
    gl.bindBuffer(gl.ARRAY_BUFFER, m.b);
    [ls.p, ls.n, ls.c].forEach((l, k) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 36, k * 12); });
    gl.uniformMatrix4fv(ls.m, false, matriz); gl.uniform1f(ls.alfa, alfa); gl.uniform1f(ls.luz, luz);
    gl.drawArrays(gl.TRIANGLES, 0, m.n);
  }

  function quadro(agora) {
    if (!ligado) return;
    requestAnimationFrame(quadro);
    const dt = Math.min(.05, (agora - antes) / 1000 || .016); antes = agora; relogio += dt;
    const w = tela.clientWidth, h = tela.clientHeight;
    if (!w || !h) return;
    if (tela.width !== w || tela.height !== h) { tela.width = w; tela.height = h; }
    if (alvoGiro) {
      const dif = Math.atan2(Math.sin(alvoGiro[0] - giro), Math.cos(alvoGiro[0] - giro));
      giro += dif * dt * 2.5; incl += (alvoGiro[1] - incl) * dt * 2.5;
      if (Math.abs(dif) < .02) alvoGiro = null;
    } else if (girando && !arrasto) giro += dt * .07;
    pintar();
    gl.viewport(0, 0, w, h); gl.clearColor(.015, .03, .07, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    const vp = C.mul(C.perspectiva(.75, w / h, .05, 60), C.olhar([0, 0, dist], [0, 0, 0]));
    const m = C.mul(C.modelo([0, 0, 0], 0, incl, 0, 1), C.modelo([0, 0, 0], giro, 0, 0, 1));

    gl.useProgram(solido);
    gl.uniformMatrix4fv(ls.vp, false, vp);
    malha(estrelas, C.modelo([0, 0, 0], giro * .2, 0, 0, 1), 1, 1);

    gl.useProgram(terra);
    for (const a of [ls.n, ls.c]) gl.disableVertexAttribArray(a);
    gl.bindTexture(gl.TEXTURE_2D, textura);
    gl.bindBuffer(gl.ARRAY_BUFFER, bEsfera);
    gl.enableVertexAttribArray(lt.p); gl.vertexAttribPointer(lt.p, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(lt.t); gl.vertexAttribPointer(lt.t, 2, gl.FLOAT, false, 20, 12);
    gl.uniformMatrix4fv(lt.vp, false, vp); gl.uniformMatrix4fv(lt.m, false, m);
    gl.drawArrays(gl.TRIANGLES, 0, V.length / 5);
    gl.disableVertexAttribArray(lt.t);

    gl.useProgram(solido);
    let semente = 0;
    const asasDe = [];
    for (const t in MAPA) {
      const cor = JOG[E.dono[t]].cor, p = noTerritorio(t), [lat, lon] = geo(t);
      const leste = [Math.cos(lon), 0, -Math.sin(lon)], norte = [-Math.sin(lat) * Math.sin(lon), Math.cos(lat), -Math.sin(lat) * Math.cos(lon)];
      const n = Math.min(5, Math.max(E.moscas[t] ? 1 : 0, Math.ceil(E.moscas[t] / 3)));
      for (let k = 0; k < n; k++) {
        const ang = relogio * (.6 + (k % 3) * .2) + k * 6.283 / n + semente++, r = n > 1 ? .032 : .012;
        const q = unit(p.map((v, i) => v + leste[i] * Math.cos(ang) * r + norte[i] * Math.sin(ang) * r)).map(v => v * (1.035 + Math.sin(relogio * 3 + k) * .006));
        const frente = leste.map((v, i) => -v * Math.sin(ang) + norte[i] * Math.cos(ang));
        const mm = C.mul(m, emPe(q, .022, frente));
        malha(corpo(cor), mm);
        asasDe.push([mm, semente]);
      }
      const forte = window.Guerra ? Guerra.unidades(t) : null;
      if (forte && forte.forte) malha(anel, C.mul(m, emPe(noTerritorio(t, 1.006), .045, norte)), 1, .3);
      if (forte && forte.tanque) malha(bola("#5b4a2a"), C.mul(m, emPe(unit(p.map((v, i) => v + norte[i] * .045)).map(v => v * 1.015), .014, leste)));
    }
    voos = voos.filter(v => relogio - v.t0 < v.dur);
    for (const v of voos) {
      const u = (relogio - v.t0) / v.dur;
      for (let k = 0; k < 6; k++) { const uu = u - k * .025; if (uu > 0) malha(bola(k ? v.cor : "#fff6c8"), C.mul(m, C.modelo(arco(v.a, v.b, uu, v.altura), 0, 0, 0, v.s * (1 - k * .13))), 1, 1); }
    }
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    for (const [mm, s] of asasDe) asas.forEach((a, i) => malha(a, C.mul(mm, C.modelo([(i ? .2 : -.2), .34, .05], (i ? .35 : -.35), 0, (i ? 1 : -1) * Math.sin(relogio * 50 + s) * .7, 1)), .5));
    if (batalha) {
      const pisca = .35 + .25 * Math.sin(relogio * 9);
      for (const [t, cor] of [[batalha.de, "#ffffff"], [batalha.para, "#ff5a3c"]]) malha(bola(cor), C.mul(m, C.modelo(noTerritorio(t, 1.02), 0, 0, 0, .06)), pisca * .7, 1);
    }
    clarões = clarões.filter(c => relogio - c.t0 < c.dur);
    for (const c of clarões) {
      const u = (relogio - c.t0) / c.dur;
      malha(bola(c.cor), C.mul(m, C.modelo(noTerritorio(c.t, 1.02), 0, 0, 0, c.tam * Math.sqrt(u))), (1 - u) * .85, 1);
      malha(anel, C.mul(m, emPe(noTerritorio(c.t, 1.015), c.tam * u * 2.2, [0, 1, 0])), 1 - u, 1);
    }
    gl.depthMask(true); gl.disable(gl.BLEND);
  }

  /* ---------- clique no globo ---------- */
  function territorioEm(px, py) {
    const w = tela.clientWidth, h = tela.clientHeight, f = Math.tan(.75 / 2);
    const d = unit([(px / w * 2 - 1) * f * w / h, (1 - py / h * 2) * f, -1]), o = [0, 0, dist];
    const b = o[0] * d[0] + o[1] * d[1] + o[2] * d[2], disc = b * b - (dist * dist - 1);
    if (disc < 0) return null;
    const s = -b - Math.sqrt(disc), q = o.map((v, k) => v + d[k] * s);
    const m = C.mul(C.modelo([0, 0, 0], 0, incl, 0, 1), C.modelo([0, 0, 0], giro, 0, 0, 1));
    const l = [0, 1, 2].map(c => m[c * 4] * q[0] + m[c * 4 + 1] * q[1] + m[c * 4 + 2] * q[2]);  // rotação inversa = transposta
    const lat = Math.asin(l[1]), lon = Math.atan2(l[0], l[2]);
    const x = (lon * 180 / Math.PI + 180) * 4, y = (84 - lat * 180 / Math.PI) * 4;
    g2.setTransform(1, 0, 0, 1, 0, 0);
    const dentro = Object.keys(MAPA).find(t => g2.isPointInPath(caminhos[t], x, y));
    if (dentro) return dentro;
    const perto = Object.keys(MAPA).map(t => [Math.hypot(MAPA[t].x - x, MAPA[t].y - y), t]).sort((a, b) => a[0] - b[0])[0];
    return perto[0] < 22 ? perto[1] : null;
  }
  let arrasto = null, andou = 0;
  tela.addEventListener("pointerdown", e => { arrasto = [e.clientX, e.clientY]; andou = 0; alvoGiro = null; tela.setPointerCapture(e.pointerId); });
  tela.addEventListener("pointermove", e => {
    const r = tela.getBoundingClientRect();
    if (arrasto) {
      const dx = e.clientX - arrasto[0], dy = e.clientY - arrasto[1];
      andou += Math.abs(dx) + Math.abs(dy); arrasto = [e.clientX, e.clientY];
      giro += dx * .005; incl = Math.max(-1.2, Math.min(1.2, incl + dy * .005));
    } else {
      const t = territorioEm(e.clientX - r.left, e.clientY - r.top);
      $("globoNome").textContent = t ? `${MAPA[t].nome} · ${JOG[E.dono[t]].nome} · ${E.moscas[t]} moscas` : "Arraste para girar, role para aproximar, clique num território para jogar.";
    }
  });
  tela.addEventListener("pointerup", e => {
    const r = tela.getBoundingClientRect();
    if (arrasto && andou < 6) {
      const t = territorioEm(e.clientX - r.left, e.clientY - r.top);
      if (t) { clicar(t); $("globoNome").textContent = $("fase").textContent.split("  ")[0]; }
    }
    arrasto = null;
  });
  tela.addEventListener("wheel", e => { e.preventDefault(); dist = Math.max(1.6, Math.min(5, dist * (e.deltaY > 0 ? 1.08 : .92))); }, { passive: false });
  $("globoGira").onclick = () => { girando = !girando; $("globoGira").textContent = girando ? "⏸ Parar de girar" : "▶ Girar"; };
  $("globoCheia").onclick = () => { document.fullscreenElement ? document.exitFullscreen() : caixa.requestFullscreen(); };

  /* ---------- abas e jogo ---------- */
  function desligar() { ligado = false; caixa.hidden = true; abaG.className = ""; }
  function ligar() {
    window.Visao?.desligar();
    ligado = true; suja = true; caixa.hidden = false;
    $("vistaMapa").hidden = true; $("arena").hidden = true;
    $("abaMapa").className = $("abaArena").className = ""; abaG.className = "ativa";
    antes = performance.now(); requestAnimationFrame(quadro);
  }
  const abaAntes = aba;
  aba = q => { if (!ligado) abaAntes(q); };
  abaG.addEventListener("click", () => { if (!ligado) ligar(); });
  for (const id of ["abaMapa", "abaArena", "abaVisao"]) $(id)?.addEventListener("click", () => {
    if (!ligado) return;
    desligar();
    if (id !== "abaVisao") abaAntes(id === "abaMapa" ? "mapa" : "arena");
  }, true);

  const lutarAntes = lutar;
  lutar = async (de, para) => {
    if (de && para && E.moscas[de] >= 2 && E.dono[de] !== E.dono[para]) {
      batalha = { de, para, a: 0 };
      if (ligado) virarPara(para);
      for (let k = 0; k < 5; k++) setTimeout(() => ligado && disparar(de, para, JOG[E.dono[de]].cor, .016), k * 160);
    }
    const r = await lutarAntes(de, para);
    batalha = null;
    return r;
  };
  function aoVivo(tipo, d) {
    if (!ligado || !batalha) return;
    if (tipo === "inicio") batalha.a = d.a;
    else if (tipo === "pedaco") for (let n = 0; n < d.disparos; n++) setTimeout(() => {
      if (!batalha) return;
      const ataque = d.k < batalha.a;
      disparar(ataque ? batalha.de : batalha.para, ataque ? batalha.para : batalha.de, "#ffe66b", .01, .7, .16);
    }, n * 120);
    else if (tipo === "fim") clarao(d.a > d.d ? batalha.para : batalha.de, "#ffb347", .13);
  }
  const nukeAntes = lancarNuclear, gasAntes = lancarGas, bombAntes = bombardear;
  lancarNuclear = async (de, para) => {
    if (ligado && apocalipse() && E.nucleares[E.dono[de]] > 0 && E.dono[de] !== E.dono[para]) { virarPara(para); disparar(de, para, "#ff7a1a", .03, 2.2, .7); setTimeout(() => clarao(para, "#ff8c2a", .5, 4), 2200); }
    return nukeAntes(de, para);
  };
  lancarGas = async (de, para) => { const ok = await gasAntes(de, para); if (ok && ligado) clarao(para, "#8fd12e", .18, 2.5); return ok; };
  bombardear = async (de, para) => { if (ligado) { virarPara(para); disparar(de, para, "#cfd8e3", .025, 1.6, .45); setTimeout(() => clarao(para, "#ff8c2a", .14), 1600); } return bombAntes(de, para); };

  window.Globo = { ligar, desligar, aoVivo, disparar, clarao, territorioEm, estado: () => ({ ligado, voos: voos.length, erro: gl.getError() }) };
})();
