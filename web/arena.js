/* Arena 3D: duas moscas e, na cabeça de cada uma, os 138.639 neurônios nas posições do FlyWire.
   Acende só o que disparou na simulação. O corpo é um desenho ilustrativo. */
const Arena = (() => {
  const canvas = document.getElementById("tela3d");
  const gl = canvas.getContext("webgl", { antialias: false, powerPreference: "high-performance" });
  const linha = document.getElementById("linha");
  const tempo = document.getElementById("tempo");
  if (!gl) {  // navegador sem 3D (ou bloqueado depois de uma falha): o jogo continua, só esta aba fica sem desenho
    document.getElementById("narra3d").textContent = "O navegador desligou o desenho 3D. Feche o navegador por completo e abra de novo; o mapa, as batalhas e os grafos continuam funcionando.";
    canvas.hidden = true;
    return { mostrar: () => Promise.resolve(), vivo: () => ({ adicionar() {}, terminar() {} }) };
  }
  const DUR = 200, REPLAY = 6000;  // ms de cérebro, ms na tela
  let N = 0, tipo, lados = null, t = 0, rodando = false, ultimo = 0, soCerebro = false;
  let giro = 0.45, incl = 0.22, dist = 4.3, terminar = null;

  function programa(vs, fs) {
    const p = gl.createProgram();
    for (const [tp, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(tp);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    return p;
  }
  let pontos, solido, linhas, esfV, esfI;
  function montarPontos() { pontos = programa(`
    attribute vec3 p; attribute float tp, at; uniform mat4 m; uniform vec3 cor; uniform float px;
    varying vec4 c;
    void main(){
      gl_Position = m * vec4(p, 1.0);
      vec3 base = tp > 2.5 ? vec3(1.0,.85,.1) : tp > 1.5 ? vec3(.2,.9,1.0) : tp > .5 ? vec3(.25,.3,.5) : vec3(.4,.45,.65);
      float a = tp > 1.5 ? .9 : .10;
      float tam = tp > 2.5 ? 8.0 : tp > 1.5 ? 3.5 : 1.0;
      if (at > 0.0) { base = mix(tp > 2.5 ? vec3(1.0,.9,.2) : cor, vec3(1.0), max(at - .5, 0.0) * 2.0); a = .35 + .65 * at; tam = max(tam, 2.5) + 6.0 * at; }
      c = vec4(base, a); gl_PointSize = tam * px;
    }`, `
    precision mediump float; varying vec4 c;
    void main(){ if (length(gl_PointCoord - .5) > .5) discard; gl_FragColor = c; }`); }
  function montarSolido() { solido = programa(`
    attribute vec3 p, n; uniform mat4 m, o; varying float luz;
    void main(){
      gl_Position = m * o * vec4(p, 1.0);
      luz = .45 + .55 * max(dot(normalize(mat3(o) * n), normalize(vec3(.4,.8,.6))), 0.0);
    }`, `
    precision mediump float; uniform vec4 cor; varying float luz;
    void main(){ gl_FragColor = vec4(cor.rgb * luz, cor.a); }`); }

  const buf = (dados, alvo = gl.ARRAY_BUFFER, uso = gl.STATIC_DRAW) => {
    const b = gl.createBuffer(); gl.bindBuffer(alvo, b); gl.bufferData(alvo, dados, uso); return b;
  };
  // esfera unitária, esticada em cada parte do corpo
  const V = [], I = [], LA = 14, LO = 20;
  for (let i = 0; i <= LA; i++) for (let j = 0; j <= LO; j++) {
    const a = Math.PI * i / LA, b = 2 * Math.PI * j / LO;
    V.push(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b));
  }
  for (let i = 0; i < LA; i++) for (let j = 0; j < LO; j++) {
    const k = i * (LO + 1) + j;
    I.push(k, k + LO + 1, k + 1, k + 1, k + LO + 1, k + LO + 2);
  }
  function montarEsfera() { esfV = buf(new Float32Array(V)); esfI = buf(new Uint16Array(I), gl.ELEMENT_ARRAY_BUFFER); }
  let posBuf, tipoBuf, atBuf, atv, pos, centroAcucar = [0, 0, 0], posMN9 = [0, 0, 0];
  function montarLinhas() { linhas = programa(`attribute vec3 p; uniform mat4 m; void main(){ gl_Position = m * vec4(p, 1.0); }`,
    `precision mediump float; uniform vec4 c; void main(){ gl_FragColor = c; }`); }
  function montar() { montarPontos(); montarSolido(); montarLinhas(); montarEsfera(); }
  montar();
  /* cada batalha cria buffers de linhas: apagar os antigos, senão a memória de vídeo enche e a tela fica branca */
  const soltar = antigos => (antigos || []).forEach(l => (l.ar || []).forEach(g => gl.deleteBuffer(g.buf)));
  const limpa = () => { for (let a = 0; a < 8; a++) gl.disableVertexAttribArray(a); };
  const proj = (m, p, w, h) => {
    const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
      q = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return [(x / q * .5 + .5) * w, (1 - (y / q * .5 + .5)) * h, q > 0];
  };
  const MAXIMO = 14;
  const etiquetas = Array.from({ length: MAXIMO }, (_, i) => i).map(k => [["entrada", "ENTRADA · neurônios do gosto (açúcar)"], ["saida", "SAÍDA · neurônio da tromba (MN9)"]].map(([classe, txt]) => {
    const d = document.createElement("div"); d.className = "etq " + classe; d.textContent = txt; d.hidden = true;
    document.getElementById("etiquetas").append(d); return d;
  }));

  const mult = (a, b) => {
    const r = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++)
      for (let k = 0; k < 4; k++) r[c * 4 + l] += a[k * 4 + l] * b[c * 4 + k];
    return r;
  };
  function camera(prop) {
    const f = 1 / Math.tan(0.35), per = new Float32Array([f / prop,0,0,0, 0,f,0,0, 0,0,-1.02,-1, 0,0,-0.2,0]);
    const cy = Math.cos(giro), sy = Math.sin(giro), cx = Math.cos(incl), sx = Math.sin(incl);
    const ry = new Float32Array([cy,0,-sy,0, 0,1,0,0, sy,0,cy,0, 0,0,0,1]);
    const rx = new Float32Array([1,0,0,0, 0,cx,sx,0, 0,-sx,cx,0, 0,0,0,1]);
    const tr = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,-(soCerebro ? dist * .62 : dist),1]);
    const meio = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,soCerebro ? 0 : .25,soCerebro ? 0 : .55,1]);
    return mult(per, mult(tr, mult(rx, mult(ry, meio))));
  }
  // matriz de um elipsoide: centro, raios e inclinação em torno de x e de z
  function obj(x, y, z, a, b, c, rx = 0, rz = 0) {
    const cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
    const R = mult(new Float32Array([cz,sz,0,0, -sz,cz,0,0, 0,0,1,0, 0,0,0,1]),
                   new Float32Array([1,0,0,0, 0,cx,sx,0, 0,-sx,cx,0, 0,0,0,1]));
    const S = new Float32Array([a,0,0,0, 0,b,0,0, 0,0,c,0, 0,0,0,1]);
    const m = mult(R, S); m[12] = x; m[13] = y; m[14] = z;
    return m;
  }
  function parte(m, o, cor) {
    gl.uniformMatrix4fv(gl.getUniformLocation(solido, "o"), false, o);
    gl.uniform4fv(gl.getUniformLocation(solido, "cor"), cor);
    gl.drawElements(gl.TRIANGLES, I.length, gl.UNSIGNED_SHORT, 0);
  }
  // uma barra fina (perna, antena) entre dois pontos
  function haste(m, a, b, r, cor) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n = Math.hypot(...d);
    const u = d.map(v => v / n), aux = Math.abs(u[1]) > .9 ? [1,0,0] : [0,1,0];
    let v = [u[1]*aux[2]-u[2]*aux[1], u[2]*aux[0]-u[0]*aux[2], u[0]*aux[1]-u[1]*aux[0]];
    const nv = Math.hypot(...v); v = v.map(x => x / nv);
    const w = [v[1]*u[2]-v[2]*u[1], v[2]*u[0]-v[0]*u[2], v[0]*u[1]-v[1]*u[0]];
    parte(m, new Float32Array([v[0]*r,v[1]*r,v[2]*r,0, d[0]/2,d[1]/2,d[2]/2,0, w[0]*r,w[1]*r,w[2]*r,0,
      (a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,1]), cor);
  }

  function corpo(m, cor, lingua, transparentes) {
    gl.useProgram(solido);
    gl.uniformMatrix4fv(gl.getUniformLocation(solido, "m"), false, m);
    gl.bindBuffer(gl.ARRAY_BUFFER, esfV); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, esfI);
    for (const nome of ["p", "n"]) {
      const l = gl.getAttribLocation(solido, nome);
      gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0);
    }
    const escuro = [cor[0] * .45, cor[1] * .45, cor[2] * .45, 1];
    if (!transparentes) {
      for (const s of [-1, 1]) {
        for (const [z, fora, frente] of [[-.85,1.15,.75], [-1.2,1.5,-.1], [-1.55,1.25,-.85]]) {
          const joelho = [s * fora * .8, -.45, z + frente * .4];
          haste(m, [s * .35, -.45, z], joelho, .05, [.16,.12,.1,1]);
          haste(m, joelho, [s * fora, -1.45, z + frente], .035, [.16,.12,.1,1]);
        }
        haste(m, [s * .25, .5, .5], [s * .42, .98, .92], .03, [.2,.15,.12,1]);         // antena
        parte(m, obj(s * .42, .98, .92, .07, .07, .07), escuro);
      }
      // probóscide: estica conforme o MN9 dispara
      const ponta = [0, -.72 - .75 * lingua, .42 + .55 * lingua];
      haste(m, [0, -.55, .3], ponta, .09, [.85,.6,.35,1]);
      parte(m, obj(...ponta, .14, .09, .14), lingua > .15 ? [1,.82,.2,1] : [.7,.45,.3,1]);
    } else {
      parte(m, obj(0, 0, 0, 1.18, .72, .6), [.75,.65,.55,.10]);                          // cabeça
      parte(m, obj(0, -.05, -1.15, .62, .55, .6), [...cor, .16]);                        // tórax, translúcido
      parte(m, obj(0, -.28, -2.35, .55, .48, .85, -.2), [...cor, .12]);                  // abdômen
      for (const s of [-1, 1]) {
        parte(m, obj(s * 1.13, .02, .02, .3, .56, .46), [.85,.12,.1,.35]);              // olho
        parte(m, obj(s * .95, .5, -2.05, .42, .025, 1.3, .12, s * .12), [.75,.85,1,.22]); // asa
      }
    }
  }

  /* Blocos: 1→1×1, 2→2×1, 3→3×1, 4→2×2, 5→3×2. */
  const colunasDe = n => n <= 3 ? n : n === 4 ? 2 : Math.ceil(Math.sqrt(n * 1.5));
  function caixaDe(k) {
    let c = document.getElementById("lado" + k);
    if (!c) { c = document.createElement("div"); c.className = "rotulo"; c.id = "lado" + k; canvas.parentNode.insertBefore(c, document.getElementById("etiquetas")); }
    return c;
  }

  function desenhar() {
    const px = 1;  // resolução simples: 5 cérebros de 138 mil pontos pesam na placa de vídeo
    const w = Math.round(canvas.clientWidth * px), h = Math.round(canvas.clientHeight * px);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.clearColor(.04, .07, .1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!N) return;
    const nT = lados ? lados.length : 2, cols = colunasDe(nT), fil = Math.ceil(nT / cols);
    const tw = w / cols, th = h / fil, cwc = canvas.clientWidth / cols, chc = canvas.clientHeight / fil;
    for (let k = 0; k < MAXIMO; k++) {
      const caixa = caixaDe(k);
      caixa.hidden = k >= nT;
      caixa.className = "rotulo" + (nT > 2 ? " peq" : "") + (nT > 6 ? " mini" : "");
      if (k >= nT) { etiquetas[k].forEach(e => e.hidden = true); continue; }
      const col = k % cols, fl = Math.floor(k / cols);
      caixa.style.left = canvas.offsetLeft + col * cwc + 8 + "px";
      caixa.style.top = canvas.offsetTop + fl * chc + 6 + "px";
      caixa.style.width = cwc - 16 + "px"; caixa.style.right = "auto";
    }
    for (let k = 0; k < nT; k++) {
      const lado = lados && lados[k];
      const col = k % cols, fl = Math.floor(k / cols);
      gl.viewport(col * tw, h - (fl + 1) * th, tw, th);
      const m = camera(tw / th);
      const cor = lado ? lado.rgb : [.5, .5, .55];
      let n = 0, lingua = 0;
      const tk = lado && lado.tv !== undefined ? lado.tv : t;
      atv.fill(0);
      if (lado) for (let s = 0; s < lado.t.length && lado.t[s] <= tk; s++) {
        const i = lado.i[s], idade = tk - lado.t[s];
        atv[i] = Math.max(atv[i], .18 + .82 * Math.exp(-idade / 7));
        if (tipo[i] === 3) { n++; lingua = Math.max(lingua, Math.exp(-idade / 25)); }
      }
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
      const semCorpo = soCerebro || nT > 9;  // exército grande: só os cérebros, para a placa aguentar
      if (!semCorpo) corpo(m, cor, lingua, false);
      gl.enable(gl.BLEND); gl.depthMask(false); gl.disable(gl.DEPTH_TEST);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.useProgram(pontos);
      gl.uniformMatrix4fv(gl.getUniformLocation(pontos, "m"), false, m);
      gl.uniform3fv(gl.getUniformLocation(pontos, "cor"), cor);
      gl.uniform1f(gl.getUniformLocation(pontos, "px"), px);
      const liga = (nome, b, tam, tp, norm) => {
        const l = gl.getAttribLocation(pontos, nome);
        gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l);
        gl.vertexAttribPointer(l, tam, tp, norm, 0, 0);
      };
      liga("p", posBuf, 3, gl.SHORT, true);
      liga("tp", tipoBuf, 1, gl.UNSIGNED_BYTE, false);
      liga("at", atBuf, 1, gl.FLOAT, false);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, atv);
      gl.drawArrays(gl.POINTS, 0, N);
      for (let a = 3; a < 8; a++) gl.disableVertexAttribArray(a);
      limpa();
      if (lado && lado.ar) {
        gl.useProgram(linhas);
        gl.uniformMatrix4fv(gl.getUniformLocation(linhas, "m"), false, m);
        const l = gl.getAttribLocation(linhas, "p");
        for (const grupo of lado.ar) {
          let q = 0;
          while (q < grupo.t.length && grupo.t[q] <= tk) q++;
          if (!q) continue;
          gl.uniform4fv(gl.getUniformLocation(linhas, "c"), grupo.ouro ? [1, .82, .1, .8] : [cor[0], cor[1], cor[2], .45]);
          gl.bindBuffer(gl.ARRAY_BUFFER, grupo.buf); gl.enableVertexAttribArray(l);
          gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0);
          gl.drawArrays(gl.LINES, 0, q * 2);
        }
        limpa();
      }
      const cw = cwc, ch = chc;
      [centroAcucar, posMN9].forEach((p, e) => {
        const [x, y, vis] = proj(m, p, cw, ch), el = etiquetas[k][e];
        el.hidden = !lado || !vis || nT > 2;  // com 3+ moscas os rótulos se atropelam
        el.style.left = canvas.offsetLeft + col * cwc + x + "px";
        el.style.top = canvas.offsetTop + fl * chc + y + "px";
      });
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.DEPTH_TEST);
      if (!semCorpo) corpo(m, cor, lingua, true);
      if (lado) lado.el.contador.textContent = `MN9 (tromba): ${n} disparos`;
    }
    grafico();
    narrar();
  }
  function narrar() {
    const el = document.getElementById("narra3d");
    if (!lados || lados.some(l => l.vivo)) return;  // ao vivo: o texto vem de adicionar()
    const mt = lados.map(l => l.t.filter((_, s) => tipo[l.i[s]] === 3)), primeira = Math.min(...mt.map(x => x[0] ?? 999));
    const n = lados[0].ordem.size, vivos = lados[0].t.filter(x => x <= t).length;
    el.textContent = t < 25 ? "① A língua tocou o açúcar: os neurônios do gosto (azul-claros) disparam."
      : t < primeira ? `② O sinal corre pelo cérebro, de neurônio em neurônio (linhas). Já ${vivos} disparos nesta rodada.`
      : "③ O sinal chegou ao neurônio da tromba (amarelo): a mosca estica a língua. Cada esticada vale 1 ponto.";
    if (t >= 200) el.textContent = "Fim da rodada. Arraste para girar o cérebro; use a barra para rebobinar.";
  }

  // gráfico de disparos: cada linha é um neurônio, na ordem em que entrou na conversa
  function grafico() {
    const c = linha.getContext("2d"), w = linha.width = linha.clientWidth, h = linha.height = linha.clientHeight;
    c.clearRect(0, 0, w, h);
    if (!lados) return;
    lados.forEach((lado, k) => {
      const x0 = k * w / lados.length + 8, larg = w / lados.length - 16;
      c.fillStyle = "#1b2f3c"; c.fillRect(x0, 0, larg, h);
      const tk = lado.tv !== undefined ? lado.tv : t, escala = lado.vivo ? Math.max(lado.ordem.size, 350) : lado.ordem.size;
      for (let s = 0; s < lado.t.length && lado.t[s] <= tk; s++) {
        const i = lado.i[s], x = x0 + lado.t[s] / DUR * larg, y = 3 + lado.ordem.get(i) / escala * (h - 6);
        if (tipo[i] === 3) { c.fillStyle = "#ffd21a"; c.fillRect(x - 1, 0, 2, h); }
        else { c.fillStyle = tipo[i] === 2 ? "#33e6ff" : lado.css; c.fillRect(x, y, 2, 2); }
      }
      c.fillStyle = "#fff"; c.fillRect(x0 + tk / DUR * larg, 0, 1, h);
    });
  }

  function quadro(agora) {
    if (rodando) {
      t = Math.min(DUR, t + (agora - ultimo) * DUR / REPLAY);
      tempo.value = t;
      if (t >= DUR) { rodando = false; fim(); }
    }
    ultimo = agora;
    // só redesenha quando algo muda (e no máximo ~20 vezes por segundo): parado não gasta placa de vídeo
    const marca = canvas.clientWidth && !gl.isContextLost() ? [N, giro, incl, dist, t, soCerebro, canvas.clientWidth, canvas.clientHeight,
      (lados || []).reduce((soma, l) => soma + l.t.length, 0)].join() : "";
    if (marca && (marca !== desenhada || lados !== ladosDesenhados) && agora - desenhado > 50) {
      desenhado = agora; desenhada = marca; ladosDesenhados = lados; desenhar();
    } else if (!marca) desenhada = "";
    requestAnimationFrame(quadro);
  }
  let desenhado = 0, desenhada = "", ladosDesenhados = null;
  function fim() { if (terminar) { terminar(); terminar = null; } }
  function repetir() { t = 0; rodando = true; ultimo = performance.now(); }

  /* dados: [{t, i, hz}], rotulos: [{titulo, sub, cor}]. Resolve quando o replay acaba. */
  function criarLado(d, rotulos, k) {
    {
      const ordem = new Map();
      for (const i of d.i) if (!ordem.has(i)) ordem.set(i, ordem.size);
      const cor = rotulos[k].cor, el = {};
      const caixa = caixaDe(k);
      caixa.textContent = "";
      for (const [nome, txt] of [["titulo", rotulos[k].titulo], ["sub", `${rotulos[k].sub} · estímulo ${d.hz} Hz`],
                                 ["total", `${ordem.size} neurônios dispararam (${d.i.length} disparos)`], ["contador", ""]]) {
        el[nome] = document.createElement("div");
        el[nome].className = nome; el[nome].textContent = txt; caixa.append(el[nome]);
      }
      el.titulo.style.color = cor;
      const rgb = [1, 3, 5].map(p => parseInt(cor.slice(p, p + 2), 16) / 255);
      const primeiro = new Map();
      d.t.forEach((x, s) => { if (!primeiro.has(d.i[s])) primeiro.set(d.i[s], x); });
      const ar = [false, true].map(ouro => {
        const lista = (d.arestas || []).filter(([a, b, r]) => !!r === ouro && primeiro.has(b))
          .map(([a, b]) => [primeiro.get(b), a, b]).sort((x, y) => x[0] - y[0]);
        const v = new Float32Array(lista.length * 6);
        lista.forEach(([, a, b], q) => { for (let c = 0; c < 3; c++) { v[q * 6 + c] = pos[a * 3 + c] / 32767; v[q * 6 + 3 + c] = pos[b * 3 + c] / 32767; } });
        return { ouro, t: lista.map(x => x[0]), buf: buf(v) };
      });
      return { t: d.t, i: d.i, ordem, rgb, css: cor, el, ar, hz: d.hz };
    }
  }

  function mostrar(dados, rotulos) {
    fim();
    soltar(lados);
    lados = dados.map((d, k) => criarLado(d, rotulos, k));
    repetir();
    return new Promise(ok => {
      terminar = ok;
      const esta = ok;
      setTimeout(() => { if (terminar === esta) fim(); }, REPLAY + 1500);  // aba escondida não anima
    });
  }

  /* Ao vivo: os disparos chegam do cérebro enquanto ele simula. Um lado de cada vez
     (só cabe um cérebro na memória). */
  function vivo(rotulos, hzs) {
    fim(); rodando = false; t = 0;
    soltar(lados);
    lados = rotulos.map((r, k) => { const l = criarLado({ t: [], i: [], hz: hzs[k], arestas: [] }, rotulos, k); l.vivo = true; l.tv = 0; l.el.total.textContent = k ? 'aguardando a vez do cérebro…' : 'iniciando…'; return l; });
    const el = document.getElementById("narra3d");
    return {
      adicionar(k, ts, is, agora) {
        const l = lados[k];
        ts.forEach((x, s) => { l.t.push(x); l.i.push(is[s]); if (!l.ordem.has(is[s])) l.ordem.set(is[s], l.ordem.size); });
        l.tv = agora; t = agora; tempo.value = agora;
        l.el.total.textContent = `${l.ordem.size} neurônios disparando agora (${l.t.length} disparos)`;
        el.textContent = `AO VIVO: o cérebro da ${rotulos[k].titulo} está sendo simulado agora, ${agora} de ${document.getElementById("duracao").value} ms. Cada ponto que acende é um neurônio disparando de verdade.`;
      },
      terminar(finais) {
        soltar(lados);
        lados = finais.map((d, k) => { const l = criarLado(d, rotulos, k); l.tv = DUR; return l; });
        t = DUR; tempo.value = DUR;
      },
    };
  }

  let arrasto = null;
  canvas.addEventListener("pointerdown", e => { arrasto = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointerup", () => arrasto = null);
  canvas.addEventListener("pointermove", e => {
    if (!arrasto) return;
    giro += (e.clientX - arrasto[0]) * .01;
    incl = Math.max(-1.4, Math.min(1.4, incl + (e.clientY - arrasto[1]) * .01));
    arrasto = [e.clientX, e.clientY];
  });
  canvas.addEventListener("wheel", e => {
    e.preventDefault();
    dist = Math.max(2.2, Math.min(9, dist * (e.deltaY > 0 ? 1.1 : .9)));
  }, { passive: false });
  tempo.addEventListener("input", () => { rodando = false; t = +tempo.value; fim(); });
  document.getElementById("repetir").addEventListener("click", repetir);
  document.getElementById("socerebro").addEventListener("change", e => soCerebro = e.target.checked);

  let dadosFixos = null;
  canvas.addEventListener("webglcontextlost", e => {
    e.preventDefault();
    document.getElementById("narra3d").textContent = "A placa de vídeo reiniciou o desenho 3D. Recuperando…";
  });
  canvas.addEventListener("webglcontextrestored", () => {
    montar(); if (dadosFixos) dadosFixos();
    desenhada = "";
    (lados || []).forEach(l => l.ar = []);  // as linhas voltam na próxima batalha
  });
  fetch("neuronios.bin").then(r => r.arrayBuffer()).then(b => {
    N = b.byteLength / 7;
    tipo = new Uint8Array(b, N * 6, N);
    pos = new Int16Array(b, 0, N * 3);
    dadosFixos = () => { posBuf = buf(pos); tipoBuf = buf(tipo); atBuf = buf(atv, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); };
    const ac = [];
    for (let i = 0; i < N; i++) { if (tipo[i] === 2) ac.push(i); if (tipo[i] === 3) posMN9 = [pos[i * 3] / 32767, pos[i * 3 + 1] / 32767, pos[i * 3 + 2] / 32767]; }
    centroAcucar = [0, 1, 2].map(c => ac.reduce((s, i) => s + pos[i * 3 + c] / 32767, 0) / ac.length);
    atv = new Float32Array(N);
    window.NEURO = { tipo };  // 2 = sente o açúcar, 3 = neurônio da tromba
    dadosFixos();
  });
  requestAnimationFrame(quadro);
  return { mostrar, vivo };
})();
