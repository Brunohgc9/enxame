/* A visão da mosca: campo de batalha em 3D, em primeira pessoa. O voo e a paisagem são encenação;
   cada tiro é um disparo do neurônio da tromba (MN9) que o cérebro simulado realmente deu. */
(() => {
  const $ = id => document.getElementById(id);
  const C = Campo3D;

  /* ---------- tela ---------- */
  const estilo = document.createElement("style");
  estilo.textContent = `
    #fps{position:relative;background:#0a1219;border-radius:8px;overflow:hidden}
    #fps canvas{width:100%;height:58vh;min-height:380px;display:block;touch-action:none;cursor:grab;outline:none}
    #fps:fullscreen canvas{height:100vh}
    .hud{position:absolute;pointer-events:none;text-shadow:0 1px 4px #000;font-weight:700}
    #hudNome{left:12px;top:10px;font-size:15px} #hudPlacar{right:12px;top:10px;font-size:20px;color:#ffd21a;text-align:right}
    #hudAviso{left:0;right:0;top:110px;text-align:center;font:700 22px Georgia,serif;padding:0 20px}
    #hudCerebro{left:12px;top:34px;width:240px;font-size:11px}
    #hudCerebro i{display:block;height:8px;background:#33e6ff;width:0;border-radius:4px;margin-top:3px;box-shadow:0 0 8px #33e6ff}
    #hudMira{left:50%;top:50%;width:26px;height:26px;margin:-13px;border:2px solid #fff9;border-radius:50%}
    #fpsBarra{position:absolute;left:8px;right:8px;top:58px;display:flex;gap:6px;flex-wrap:wrap}
    #fpsBarra button{margin:0;padding:6px 10px;font-size:12px}`;
  document.head.append(estilo);

  const aba3 = document.createElement("button");
  aba3.id = "abaVisao"; aba3.textContent = "🪰 Visão da mosca (3D)";
  $("abaArena").after(aba3);

  const caixa = document.createElement("div");
  caixa.id = "fps"; caixa.hidden = true;
  caixa.innerHTML = `<canvas tabindex="0" aria-label="campo de batalha em 3D visto pela mosca"></canvas>
    <div class="hud" id="hudNome"></div><div class="hud" id="hudPlacar"></div><div class="hud" id="hudAviso"></div>
    <div class="hud" id="hudCerebro"><span></span><i></i></div><div class="hud" id="hudMira"></div>
    <div id="fpsBarra">
      <button data-cam="olhos">👁 Olhos da mosca</button><button data-cam="atras" class="sec">🎥 Atrás dela</button>
      <button data-cam="cinema" class="sec">🎬 Cinema</button><button data-cam="voar" class="sec">🕹 Pilotar (WASD)</button>
      <button id="fpsAnt" class="sec">◀ mosca</button><button id="fpsProx" class="sec">mosca ▶</button>
      <button id="fpsOlho" class="sec">⬡ Olho composto: ligado</button><button id="fpsRep" class="sec">↻ Repetir</button>
      <button id="fpsCheia" class="sec">⛶ Tela cheia</button>
    </div>`;
  $("arena").after(caixa);
  const nota = document.createElement("div");
  nota.className = "legenda"; nota.hidden = true;
  nota.textContent = "O voo, a paisagem e o olho composto são encenação do jogo: o cérebro simulado não enxerga o campo, ele só prova açúcar. O que é real: cada tiro sai no instante em que o neurônio da tromba daquela mosca disparou.";
  caixa.after(nota);

  /* ---------- WebGL ---------- */
  const tela = caixa.querySelector("canvas");
  const gl = tela.getContext("webgl", { antialias: true });
  if (!gl) { aba3.disabled = true; aba3.title = "Este navegador não tem WebGL"; return; }
  function programa(vs, fs) {
    const p = gl.createProgram();
    for (const [tipo, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }
  const cena = programa(`attribute vec3 p,n,c;uniform mat4 vp,m;varying vec3 vc,vn,vw;varying float vd;
    void main(){vec4 w=m*vec4(p,1.);vw=w.xyz;vn=mat3(m)*n;vc=c;gl_Position=vp*w;vd=gl_Position.w;}`,
    `precision mediump float;varying vec3 vc,vn,vw;varying float vd;uniform vec3 nevoa,olhoEm,lp[4],lc[4];uniform float alfa,luz;
    void main(){vec3 n=normalize(vn),v=normalize(olhoEm-vw);if(dot(n,v)<0.)n=-n;vec3 sol=normalize(vec3(.4,.75,.3));
    vec3 amb=mix(vec3(.30,.27,.24),nevoa*.62,n.y*.5+.5);float d=max(dot(n,sol),0.);
    vec3 cor=vc*(amb+vec3(1.,.93,.8)*d*.72);cor+=vec3(1.,.95,.85)*pow(max(dot(n,normalize(sol+v)),0.),40.)*.22;
    for(int i=0;i<4;i++){vec3 l=lp[i]-vw;float q=dot(l,l);cor+=(vc+.15)*lc[i]*max(dot(n,normalize(l)),0.)/(1.+q*.09);}
    cor=mix(cor,vc,luz);float f=clamp((vd-45.)/150.,0.,1.)*(1.-luz*.7);gl_FragColor=vec4(mix(cor,nevoa,f),alfa);}`);
  const ceuProg = programa(`attribute vec2 p;varying vec2 q;void main(){q=p;gl_Position=vec4(p,0.,1.);}`,
    `precision mediump float;varying vec2 q;uniform vec3 frente,lado,cima,base;uniform vec2 abre;uniform float tempo;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float r(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){vec3 d=normalize(frente+lado*q.x*abre.x+cima*q.y*abre.y);float alto=clamp(d.y,0.,1.);
    vec3 c=mix(base,base*vec3(.45,.6,.95),sqrt(alto));vec3 sol=normalize(vec3(.4,.45,.75));float s=max(dot(d,sol),0.);
    c+=vec3(1.,.85,.55)*(pow(s,600.)*1.4+pow(s,12.)*.28);
    if(d.y>0.02){vec2 p=d.xz/(d.y+.12)*1.6+vec2(tempo*.015,0.);float n=r(p)*.55+r(p*2.3)*.3+r(p*5.1)*.15;
    c=mix(c,vec3(1.),smoothstep(.52,.82,n)*.75*smoothstep(.02,.25,d.y));}
    gl_FragColor=vec4(c,1.);}`);
  const olho = programa(`attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`,
    `precision highp float;varying vec2 uv;uniform sampler2D img;uniform vec2 tam;uniform float flash;
    void main(){vec2 q=uv*tam;float r=max(3.5,tam.y/180.);vec2 g=vec2(r*1.732,r*3.);
    vec2 a=mod(q,g)-g*.5,b=mod(q-g*.5,g)-g*.5;vec2 h=dot(a,a)<dot(b,b)?a:b;vec3 c=texture2D(img,(q-h)/tam).rgb;
    float borda=smoothstep(r*.72,r*.98,length(h));c=mix(c*1.12,c*.35,borda);
    vec2 d=uv-.5;c*=1.-smoothstep(.34,.72,length(d*vec2(1.,.9)))*.85;gl_FragColor=vec4(mix(c,vec3(1.),flash),1.);}`);
  const loc = {
    p: gl.getAttribLocation(cena, "p"), n: gl.getAttribLocation(cena, "n"), c: gl.getAttribLocation(cena, "c"),
    vp: gl.getUniformLocation(cena, "vp"), m: gl.getUniformLocation(cena, "m"), nevoa: gl.getUniformLocation(cena, "nevoa"),
    alfa: gl.getUniformLocation(cena, "alfa"), luz: gl.getUniformLocation(cena, "luz"), olhoEm: gl.getUniformLocation(cena, "olhoEm"),
    lp: gl.getUniformLocation(cena, "lp[0]"), lc: gl.getUniformLocation(cena, "lc[0]"),
    cq: gl.getAttribLocation(ceuProg, "p"), frente: gl.getUniformLocation(ceuProg, "frente"), lado: gl.getUniformLocation(ceuProg, "lado"),
    cima: gl.getUniformLocation(ceuProg, "cima"), base: gl.getUniformLocation(ceuProg, "base"), abre: gl.getUniformLocation(ceuProg, "abre"), tempo: gl.getUniformLocation(ceuProg, "tempo"),
    q: gl.getAttribLocation(olho, "p"), tam: gl.getUniformLocation(olho, "tam"), flash: gl.getUniformLocation(olho, "flash"),
  };
  const buf = dados => {
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dados), gl.STATIC_DRAW);
    return { b, n: dados.length / 9 };
  };
  const quadro = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadro); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const textura = gl.createTexture(), fundo = gl.createFramebuffer(), prof = gl.createRenderbuffer();
  let fw = 0, fh = 0;
  function prepararFundo(w, h) {
    if (w === fw && h === fh) return;
    fw = w; fh = h;
    gl.bindTexture(gl.TEXTURE_2D, textura);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindRenderbuffer(gl.RENDERBUFFER, prof); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fundo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, textura, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, prof);
  }

  /* ---------- malhas ---------- */
  const corpos = {}, corpo = cor => corpos[cor] || (corpos[cor] = buf(C.corpoMosca(cor)));
  const asas = [buf(C.asa(-1)), buf(C.asa(1))];
  const colmeias = {}, colmeia = cor => colmeias[cor] || (colmeias[cor] = buf(C.colmeia(cor)));
  const cacas = {}, jato = cor => cacas[cor] || (cacas[cor] = buf(C.caca(cor)));
  const torrao = buf(C.cubo()), onda = buf(C.anel()), bico = buf(C.tromba());
  const bolas = {}, bola = cor => bolas[cor] || (bolas[cor] = buf(C.esfera(C.rgb(cor))));

  /* ---------- o campo ---------- */
  let chao = null, local = "", moscas = [], tiros = [], faiscas = [], nuvens = [], jatos = [], nuke = null;
  let ligada = false, batalha = null, camera = "olhos", escolhida = 0, composto = true;
  let relogio = 0, tremor = 0, flash = 0, aviso = "", avisoAte = 0, anterior = 0, orbita = [0, .35];
  const piloto = { p: [0, 6, -30], rumo: 0, arf: 0 }, teclas = new Set();

  const bioma = t => {
    const y = MAPA[t].y, c = MAPA[t].cont;
    if (y < 75 || ["ala", "gro", "cno"].includes(t)) return "neve";
    if (["omd", "nil", "per", "mag", "auo", "est"].includes(t)) return "deserto";
    if (c === "as" || ["con", "sic", "ins", "les", "sud", "gui"].includes(t)) return "selva";
    return "campo";
  };
  function montarLocal(t) {
    if (t === local) return;
    local = t;
    const c = C.cenario(t, bioma(t));
    if (chao) gl.deleteBuffer(chao.b);
    chao = { ...buf(c.dados), altura: c.altura, ceu: c.ceu };
  }
  function esquadrao(n, lado, cor, rotulo) {
    return Array.from({ length: n }, (_, k) => {
      const x = (k % 4 - (Math.min(n, 4) - 1) / 2) * 3.4, fila = Math.floor(k / 4);
      return {
        lado, cor, nome: `${rotulo} ${k + 1}`, base: [x, 4 + fila * 2.6 + (k % 2) * .9, lado * (7 + fila * 3.5)],
        p: [x, 2, lado * 24], rumo: lado < 0 ? 0 : Math.PI, arf: 0, rol: 0, semente: k * 2.7 + lado, mn9t: [], tiro: 0, feitos: 0, caiu: 0, neuronios: null,
      };
    });
  }
  function preparar(de, para, a, d) {
    montarLocal(para);
    const ja = JOG[E.dono[de]], jd = JOG[E.dono[para]];
    moscas = [...esquadrao(a, -1, ja.cor, `${ja.nome} · atacante`), ...esquadrao(d, 1, jd.cor, `${jd.nome} · defensora`)];
    tiros = []; faiscas = []; nuvens = []; nuke = null;
    for (const [t, lado] of [[de, -1], [para, 1]]) if (E.gas[t] > 0) soltarNuvem(lado * 12);
    batalha = { a, d, inicio: 0, tocando: false, titulo: `${MAPA[de].nome} → ${MAPA[para].nome}`, cores: [ja.cor, jd.cor], placar: [0, 0], fim: null };
    if (escolhida >= moscas.length) escolhida = 0;
    avisar(`Batalha de ${MAPA[para].nome}. Os cérebros estão provando o açúcar…`, 60);
  }
  function parado() {
    if (moscas.length) return;
    const t = Object.keys(MAPA).find(k => E.dono[k] === 0) || Object.keys(MAPA)[0];
    montarLocal(t);
    moscas = [...esquadrao(4, -1, JOG[E.dono[t]].cor, `Patrulha de ${MAPA[t].nome}`)];
    avisar(`${MAPA[t].nome}: esperando a guerra. Ataque no mapa ou ligue "Moscas jogam sozinhas".`, 8);
  }
  function avisar(texto, segundos = 4) { aviso = texto; avisoAte = relogio + segundos; }

  /* ---------- a batalha de verdade: os instantes dos disparos viram tiros ---------- */
  const DURACAO = 9, TAM = 1.6;  // segundos de tela para os 200 ms de cérebro
  function tocar(r) {
    if (!batalha) return Promise.resolve();
    const { a, d } = batalha, lados = r.lados;
    const semear = (lista, total) => {  // sem cérebro (modo rápido): espalha o placar sorteado
      lista.forEach(m => { m.mn9t = []; m.neuronios = null; });
      for (let k = 0; k < total; k++) lista[k % lista.length].mn9t.push(20 + Math.random() * 170);
      lista.forEach(m => m.mn9t.sort((x, y) => x - y));
    };
    if (lados && lados.length === a + d) moscas.forEach((m, k) => { m.mn9t = lados[k].mn9t || []; m.neuronios = lados[k].t; });
    else if (lados && lados.length === 2) moscas.forEach((m, k) => { const l = lados[k < a ? 0 : 1]; m.mn9t = l.mn9t || []; m.neuronios = l.t; });
    else { semear(moscas.slice(0, a), r.a); semear(moscas.slice(a), r.d); }
    moscas.forEach(m => { m.tiro = 0; m.feitos = 0; m.caiu = 0; });
    batalha.r = r; batalha.inicio = relogio; batalha.tocando = true; batalha.placar = [0, 0];
    avisar(r.lados ? "Fogo! Cada tiro é um disparo do neurônio da tromba." : "Fogo! (batalha sem cérebro: tiros sorteados)", 3);
    return new Promise(feito => setTimeout(feito, (DURACAO + .8) * 1000));
  }
  /* o que chega do simulador vira ação na hora: cada disparo da tromba é um tiro */
  function aoVivo(tipo, dado) {
    if (!ligada || !batalha) return;
    if (tipo === "inicio") {
      batalha.vivo = true; batalha.placar = [0, 0]; moscas.forEach(m => { m.feitos = 0; m.caiu = 0; m.brilho = 0; });
      avisar("Os cérebros estão pensando agora. Cada tiro é a tromba de uma mosca esticando.", 6);
    } else if (tipo === "pedaco") {
      const m = moscas[dado.k], vez = batalha;
      if (!m) return;
      m.brilho = Math.min(1, dado.ativos / 60);
      for (let n = 0; n < dado.disparos; n++) setTimeout(() => { if (batalha === vez && ligada) { m.feitos++; atirar(m); } }, n * 140);
    } else if (tipo === "fim") {
      batalha.r = dado; batalha.fim = dado;
      avisar(`${dado.a} × ${dado.d} disparos: ${dado.a > dado.d ? "o ataque vence!" : "a defesa resiste!"}`, 5);
    }
  }
  function derrubar(lado, quantas) {
    const vivas = moscas.filter(m => m.lado === lado && !m.caiu);
    vivas.slice(-quantas).forEach((m, k) => { m.caiu = relogio + k * .35; estourar(m.p, "#ffb347", 26); });
    tremor = .5;
  }

  /* ---------- efeitos ---------- */
  function estourar(p, cor, n = 14, forca = 9) {
    for (let k = 0; k < n; k++) faiscas.push({ p: [...p], v: [0, 1, 2].map(() => (Math.random() - .5) * forca), ate: relogio + .4 + Math.random() * .7, cor, s: .08 + Math.random() * .18 });
    if (faiscas.length > 700) faiscas.splice(0, faiscas.length - 700);
  }
  function atirar(m) {
    const inimigas = moscas.filter(o => o.lado !== m.lado && !o.caiu);
    const alvo = inimigas[Math.floor(Math.random() * inimigas.length)];
    const boca = [m.p[0], m.p[1] - .45, m.p[2] - m.lado * 1.2];
    const para = alvo ? alvo.p.map(v => v + (Math.random() - .5) * 1.4) : [boca[0], boca[1], boca[2] - m.lado * 30];
    tiros.push({ de: boca, para, t0: relogio, cor: m.cor });
    estourar(boca, "#fff3b0", 5, 3);
    batalha.placar[m.lado < 0 ? 0 : 1]++;
  }
  function soltarNuvem(z) {
    for (let k = 0; k < 16; k++) nuvens.push({ p: [(Math.random() - .5) * 14, 2 + Math.random() * 5, z + (Math.random() - .5) * 10], s: 1.2 + Math.random() * 2.2, f: Math.random() * 6 });
  }

  function atualizar(dt) {
    let tms = -1;
    if (batalha && batalha.tocando) {
      tms = Math.min(200, (relogio - batalha.inicio) / DURACAO * 200);
      moscas.forEach(m => {
        if (m.caiu) return;
        while (m.tiro < m.mn9t.length && m.mn9t[m.tiro] <= tms) { m.tiro++; m.feitos++; atirar(m); }
      });
      if (tms >= 200) { batalha.tocando = false; batalha.fim = batalha.r; avisar(`${batalha.r.a} × ${batalha.r.d} disparos: ${batalha.r.a > batalha.r.d ? "o ataque vence!" : "a defesa resiste!"}`, 5); }
    }
    for (const m of moscas) {
      m.brilho = Math.max(0, (m.brilho || 0) - dt * 1.4);
      if (m.caiu && relogio > m.caiu) {  // queda em parafuso
        m.p[1] = Math.max(chao.altura(m.p[0], m.p[2]) + .45, m.p[1] - dt * 7);
        if (m.p[1] > chao.altura(m.p[0], m.p[2]) + .5) { m.rol += dt * 9; m.arf += dt * 4; if (Math.random() < .3) estourar(m.p, "#555b66", 1, 1); }
        continue;
      }
      const t = relogio + m.semente, luta = batalha && batalha.tocando ? 1 : .35;
      const meta = [m.base[0] + Math.sin(t * 1.3) * 2.2 * luta, m.base[1] + Math.sin(t * 2.1) * .7, m.base[2] + Math.cos(t * .9) * 2.6 * luta];
      m.p = m.p.map((v, k) => v + (meta[k] - v) * Math.min(1, dt * 1.1));
      m.rumo = (m.lado < 0 ? 0 : Math.PI) + Math.sin(t * .8) * .12;
      m.rol = Math.sin(t * 1.3) * .2 * luta; m.arf = Math.sin(t * 2.1) * .06;
    }
    faiscas = faiscas.filter(f => f.ate > relogio);
    faiscas.forEach(f => { f.p = f.p.map((v, k) => v + f.v[k] * dt); f.v[1] -= dt * 6; });
    tiros = tiros.filter(s => { if (relogio - s.t0 < .45) return true; estourar(s.para, s.cor, 6, 5); return false; });
    jatos = jatos.filter(j => relogio - j.t0 < 4);
    for (const j of jatos) if (!j.largou && relogio - j.t0 > 2) { j.largou = true; estourar([0, chao.altura(0, 12) + 1, 12], "#ff8c2a", 120, 22); tremor = 1; flash = .5; }
    if (camera === "voar") {
      const gira = (teclas.has("a") || teclas.has("arrowleft") ? 1 : 0) - (teclas.has("d") || teclas.has("arrowright") ? 1 : 0);
      const sobe = (teclas.has(" ") || teclas.has("arrowup") ? 1 : 0) - (teclas.has("shift") || teclas.has("arrowdown") ? 1 : 0);
      const anda = (teclas.has("w") ? 1 : 0) - (teclas.has("s") ? .6 : 0);
      piloto.rumo += gira * dt * 1.9;
      piloto.p[0] += Math.sin(piloto.rumo) * anda * dt * 16; piloto.p[2] += Math.cos(piloto.rumo) * anda * dt * 16;
      piloto.p[0] = Math.max(-130, Math.min(130, piloto.p[0])); piloto.p[2] = Math.max(-130, Math.min(130, piloto.p[2]));
      piloto.p[1] = Math.max(chao.altura(piloto.p[0], piloto.p[2]) + .8, Math.min(60, piloto.p[1] + sobe * dt * 10));
    }
    tremor = Math.max(0, tremor - dt * .7); flash = Math.max(0, flash - dt * .5);
    return tms;
  }

  /* ---------- desenho ---------- */
  function desenharMalha(m, matriz, alfa = 1, luz = 0) {
    gl.bindBuffer(gl.ARRAY_BUFFER, m.b);
    for (const [k, l] of [loc.p, loc.n, loc.c].entries()) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 36, k * 12); }
    gl.uniformMatrix4fv(loc.m, false, matriz); gl.uniform1f(loc.alfa, alfa); gl.uniform1f(loc.luz, luz);
    gl.drawArrays(gl.TRIANGLES, 0, m.n);
  }
  const moldes = {}, molde = (nome, cor) => moldes[nome + cor] || (moldes[nome + cor] = buf(C[nome](cor)));
  const unidadesDe = t => (t && window.Guerra ? Guerra.unidades(t) : null);
  function desenharCampo(em, cores) {
    const y = (x, z) => chao.altura(x, z);
    desenharMalha(molde("lago", local && bioma(local) === "neve" ? [.72, .86, .95] : [.16, .42, .62]), em([-24, y(-24, 4) + .5, 4], [9, 1, 13]));
    for (const lado of [-1, 1]) {
      const cor = cores[lado < 0 ? 0 : 1], t = batalha ? (lado < 0 ? batalha.de : batalha.para) : local;
      // vila do enxame
      for (let k = 0; k < 9; k++) { const x = (k % 3 - 1) * 6 + (lado * (k > 5 ? 11 : 0)), z = lado * (30 + Math.floor(k / 3) * 7); if (Math.abs(x) > 4 || k > 2) desenharMalha(molde("casa", cor), em([x + 9 * lado, y(x + 9 * lado, z), z], .9 + (k % 3) * .2, k * 1.3)); }
      const u = unidadesDe(t);
      if (u) {
        for (let k = 0; k < u.tanque; k++) { const x = -11 + k * 4, z = lado * (13 - (batalha && batalha.tocando ? Math.sin(relogio * .7 + k) * 2 : 0)); desenharMalha(molde("besouro", cor), em([x, y(x, z), z], 1.5, lado < 0 ? 0 : Math.PI)); }
        for (let k = 0; k < u.artilha; k++) { const x = 9 + k * 4.5, z = lado * 17; desenharMalha(molde("artilharia", cor), em([x, y(x, z), z], 1.4, lado < 0 ? 0 : Math.PI)); }
        if (u.forte) for (let k = 0; k < u.forte; k++) desenharMalha(molde("trincheira", cor), em([0, y(0, lado * (11 + k * 2.6)), lado * (11 + k * 2.6)], 1, lado < 0 ? 0 : Math.PI));
        for (let k = 0; k < u.medica; k++) { const x = -15 - k * 3.5, z = lado * 22; desenharMalha(molde("medica", cor), em([x, y(x, z), z], 1.5)); }
      }
      // infantaria: uma soldada no chão para cada mosca que ficou na retaguarda
      const reserva = Math.min(24, Math.max(0, (t ? E.moscas[t] : 0) - (batalha ? (lado < 0 ? batalha.a : batalha.d) : 4)));
      for (let k = 0; k < reserva; k++) {
        const marcha = batalha && batalha.tocando ? Math.sin(relogio * 1.6 + k) * 1.2 : 0;
        const x = (k % 8 - 3.5) * 2.1, z = lado * (16 + Math.floor(k / 8) * 2.4) - lado * marcha, pulo = Math.abs(Math.sin(relogio * 7 + k)) * (marcha ? .12 : .02);
        desenharMalha(corpo(cor), em([x, y(x, z) + .5 + pulo, z], .7, lado < 0 ? 0 : Math.PI));
      }
    }
  }
  function sombras() {
    const b = molde("disco", "");
    moscas.forEach(m => desenharMalha(b, C.modelo([m.p[0], chao.altura(m.p[0], m.p[2]) + .12, m.p[2]], m.rumo, 0, 0, [.95, 1, 1.5]), Math.max(.08, .42 - m.p[1] * .04), 1));
  }
  function clima(em, olhoEm) {
    const tipo = local && bioma(local), inverno = window.Guerra && Guerra.estacao().nome === "Inverno";
    const chuva = tipo === "selva", neve = tipo === "neve" || (inverno && tipo === "campo"), areia = tipo === "deserto";
    if (!chuva && !neve && !areia) return;
    const pingo = bola(chuva ? "#9fc4ff" : neve ? "#ffffff" : "#e8c48a");
    for (let k = 0; k < 110; k++) {
      const a = (k * 73.13) % 40 - 20, c = (k * 41.77) % 40 - 20;
      const vel = chuva ? 22 : neve ? 2.2 : 1.2;
      const py = 14 - ((relogio * vel + k * 1.37) % 15), px = a + (areia ? ((relogio * 9 + k) % 40) - 20 : neve ? Math.sin(relogio + k) : 0);
      desenharMalha(pingo, em([olhoEm[0] + px, Math.max(.2, py), olhoEm[2] + c], chuva ? [.015, .35, .015] : neve ? .06 : [.12, .02, .02]), .65, 1);
    }
  }
  function pontoDeVista() {
    const m = moscas[escolhida % moscas.length];
    if (camera === "voar") {
      const f = [Math.sin(piloto.rumo), 0, Math.cos(piloto.rumo)];
      return [piloto.p, [piloto.p[0] + f[0] * 10, piloto.p[1] - 1, piloto.p[2] + f[2] * 10]];
    }
    if (camera === "cinema") {
      const ang = orbita[0] + relogio * .12, r = 27;
      return [[Math.sin(ang) * r * Math.cos(orbita[1]), 7 + Math.sin(orbita[1]) * r, Math.cos(ang) * r * Math.cos(orbita[1])], [0, 4, 0]];
    }
    const giro = m.rumo + orbita[0], f = [Math.sin(giro), 0, Math.cos(giro)];
    if (camera === "atras") return [[m.p[0] - f[0] * 7, m.p[1] + 2.6 + orbita[1] * 3, m.p[2] - f[2] * 7], [m.p[0] + f[0] * 6, m.p[1], m.p[2] + f[2] * 6]];
    const o = [m.p[0] + f[0] * .55, m.p[1] + .3, m.p[2] + f[2] * .55];
    return [o, [o[0] + f[0] * 10, o[1] + (.35 - orbita[1]) * 6, o[2] + f[2] * 10]];
  }
  function quadroNovo(agora) {
    if (!ligada) return;
    requestAnimationFrame(quadroNovo);
    const dt = Math.min(.05, (agora - anterior) / 1000 || .016);
    anterior = agora; relogio += dt;
    const tms = atualizar(dt);
    const escala = Math.min(1.5, devicePixelRatio || 1), w = Math.round(tela.clientWidth * escala), h = Math.round(tela.clientHeight * escala);
    if (!w || !h) return;
    if (tela.width !== w || tela.height !== h) { tela.width = w; tela.height = h; }
    const usaOlho = composto && camera === "olhos";
    prepararFundo(w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, usaOlho ? fundo : null);
    gl.viewport(0, 0, w, h);
    const ceu = nuke ? chao.ceu.map((v, k) => v * .45 + [.5, .2, .05][k]) : chao.ceu;
    gl.clearColor(...ceu, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);
    const [olhoEm, alvo] = pontoDeVista(), fov = camera === "olhos" ? 1.5 : 1.1;
    {  // céu primeiro, sem profundidade
      const f = C.norm(alvo.map((x, k) => x - olhoEm[k])), l = C.norm([-f[2], 0, f[0]]), cm = [l[1] * f[2] - l[2] * f[1], l[2] * f[0] - l[0] * f[2], l[0] * f[1] - l[1] * f[0]];
      gl.disable(gl.DEPTH_TEST); gl.useProgram(ceuProg);
      for (const i of [1, 2]) gl.disableVertexAttribArray(i);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadro); gl.enableVertexAttribArray(loc.cq); gl.vertexAttribPointer(loc.cq, 2, gl.FLOAT, false, 0, 0);
      gl.uniform3fv(loc.frente, f); gl.uniform3fv(loc.lado, l); gl.uniform3fv(loc.cima, cm); gl.uniform3fv(loc.base, ceu);
      gl.uniform2f(loc.abre, Math.tan(fov / 2) * w / h, Math.tan(fov / 2)); gl.uniform1f(loc.tempo, relogio);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(cena);
    {  // cada tiro e explosão ilumina o chão em volta
      const pos = new Float32Array(12), cor = new Float32Array(12);
      const fontes = [...tiros.slice(-3).map(t => [t.de, [1.1, .9, .4]]), ...faiscas.slice(-1).map(f => [f.p, [1.4, .7, .25]])];
      if (nuke) fontes.unshift([[0, 9, 8], [30, 14, 4]]);
      fontes.slice(0, 4).forEach(([p, c], k) => { pos.set(p, k * 3); cor.set(c, k * 3); });
      gl.uniform3fv(loc.lp, pos); gl.uniform3fv(loc.lc, cor); gl.uniform3fv(loc.olhoEm, olhoEm);
    }
    const abanar = () => (Math.random() - .5) * tremor * .8;
    const vista = C.olhar([olhoEm[0] + abanar(), olhoEm[1] + abanar(), olhoEm[2]], alvo);
    gl.uniformMatrix4fv(loc.vp, false, C.mul(C.perspectiva(fov, w / h, .12, 400), vista));
    gl.uniform3fv(loc.nevoa, ceu);
    const em = (p, s, ry = 0, rx = 0, rz = 0) => C.modelo(p, ry, rx, rz, s);
    desenharMalha(chao, em([0, 0, 0], 1));
    const cores = batalha ? batalha.cores : [moscas[0].cor, moscas[0].cor];
    desenharMalha(colmeia(cores[0]), em([0, chao.altura(0, -38), -38], 1.3));
    desenharMalha(colmeia(cores[1]), em([0, chao.altura(0, 38), 38], 1.3, Math.PI));
    desenharMalha(torrao, em([0, chao.altura(0, 0), 0], 1.2, relogio * .2));
    desenharCampo(em, cores);
    moscas.forEach((m, k) => {
      const primeira = camera === "olhos" && k === escolhida % moscas.length;
      if (!primeira) desenharMalha(corpo(m.cor), em(m.p, TAM, m.rumo, m.arf, m.rol));
      else desenharMalha(bico, C.mul(em(m.p, 1, m.rumo + orbita[0], m.arf, 0), em([0, 0, .25], 1)));  // de si, só vê a tromba
    });
    jatos.forEach(j => {
      const u = relogio - j.t0, p = [(u - 2) * j.lado * 26, 15, 12];
      desenharMalha(jato(j.cor), em(p, 1.5, j.lado * Math.PI / 2, 0, Math.sin(u * 3) * .15));
      if (u > 1.4 && u < 2) desenharMalha(bola("#20262e"), em([p[0], 15 - (u - 1.4) * 22, 12], [.5, .9, .5]));
    });
    tiros.forEach(s => {
      const u = Math.min(1, (relogio - s.t0) / .45), v = s.para.map((x, k) => x - s.de[k]), n = Math.hypot(...v) || 1;
      desenharMalha(bola("#ffe66b"), em(s.de.map((x, k) => x + v[k] * u), [.13, .13, 1.1], Math.atan2(v[0], v[2]), -Math.asin(v[1] / n)), 1, 1);
    });
    faiscas.forEach(f => desenharMalha(bola(f.cor), em(f.p, f.s), 1, 1));
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    sombras(); clima(em, olhoEm);
    moscas.forEach((m, k) => {
      const bate = m.caiu && relogio > m.caiu ? .2 : Math.sin(relogio * 55 + m.semente) * .75;
      const base = em(m.p, TAM, m.rumo, m.arf, m.rol), minha = camera === "olhos" && k === escolhida % moscas.length;
      if (minha) return;  // de dentro, as próprias asas só atrapalhariam
      asas.forEach((a, i) => desenharMalha(a, C.mul(base, em([(i ? .2 : -.2), .34, .05], 1, (i ? .35 : -.35), 0, (i ? 1 : -1) * bate)), .55));
    });
    moscas.forEach((m, k) => {  // o cérebro pensando: um brilho na cabeça, do tamanho da atividade que chegou
      if (!(m.brilho > .02) || (camera === "olhos" && k === escolhida % moscas.length)) return;
      desenharMalha(bola("#43ecff"), em([m.p[0], m.p[1] + 1.25, m.p[2] - m.lado * .9], .18 + m.brilho * .55), .25 + m.brilho * .5, 1);
    });
    nuvens.forEach(n => desenharMalha(bola("#8fd12e"), em([n.p[0] + Math.sin(relogio * .5 + n.f) * 1.5, n.p[1] + Math.sin(relogio * .8 + n.f), n.p[2]], n.s), .2, 1));
    if (nuke) {
      const u = relogio - nuke, sobe = Math.min(1, u / 4), some = Math.max(0, 1 - (u - 9) / 4);
      for (let k = 0; k < 9; k++) desenharMalha(bola(k < 4 ? "#ff7a1a" : "#8a6a5a"), em([0, 2 + k * 2.1 * sobe, 8], 3 - k * .1 + u * .15), .7 * some, 1);
      for (let k = 0; k < 9; k++) desenharMalha(bola(k % 2 ? "#ffb02e" : "#d8552a"), em([Math.cos(k * .7) * 8 * sobe, 2 + 19 * sobe + Math.sin(k * 2) * 1.5, 8 + Math.sin(k * .7) * 8 * sobe], 5 + 3 * sobe), .8 * some, 1);
      desenharMalha(onda, em([0, 1.5, 8], u * 16), Math.max(0, .9 - u / 5), 1);
      if (some <= 0) nuke = null;
    }
    gl.depthMask(true); gl.disable(gl.BLEND);
    if (usaOlho) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.DEPTH_TEST);
      gl.useProgram(olho);
      gl.bindTexture(gl.TEXTURE_2D, textura);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadro);
      gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
      gl.enableVertexAttribArray(loc.q); gl.vertexAttribPointer(loc.q, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(loc.tam, w, h); gl.uniform1f(loc.flash, Math.min(1, flash));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    escrever(tms);
  }

  let ultimoHud = 0;
  function escrever(tms) {
    if (relogio - ultimoHud < .1) return;
    ultimoHud = relogio;
    const m = moscas[escolhida % moscas.length];
    $("hudNome").textContent = camera === "voar" ? "Você está pilotando: W S andam, A D viram, espaço sobe, shift desce"
      : camera === "cinema" ? (batalha ? batalha.titulo : "Patrulha") : `🪰 ${m.nome}${m.caiu ? " (abatida)" : ""} · ${m.feitos} tiro(s)`;
    $("hudNome").style.color = camera === "voar" ? "#fff" : m.cor;
    $("hudPlacar").textContent = batalha ? `${batalha.placar[0]} × ${batalha.placar[1]}` : "";
    $("hudAviso").textContent = relogio < avisoAte ? aviso : "";
    $("hudMira").hidden = camera !== "olhos";
    const ativos = m.neuronios && tms >= 0 ? m.neuronios.reduce((s, t) => s + (t <= tms && t > tms - 10 ? 1 : 0), 0) : 0;
    $("hudCerebro").hidden = !(m.neuronios && batalha && batalha.tocando);
    $("hudCerebro").firstChild.textContent = `cérebro desta mosca: ${Math.round(tms)} de 200 ms · ${ativos} disparos nos últimos 10 ms`;
    $("hudCerebro").lastChild.style.width = Math.min(100, Math.sqrt(ativos) * 4) + "%";
  }

  /* ---------- controles ---------- */
  function ligar() {
    ligada = true; caixa.hidden = false; nota.hidden = false;
    $("vistaMapa").hidden = true; $("arena").hidden = true;
    $("abaMapa").className = $("abaArena").className = ""; aba3.className = "ativa";
    parado(); anterior = performance.now(); requestAnimationFrame(quadroNovo);
  }
  const abaAntes = aba;
  aba = q => { if (!ligada) abaAntes(q); };  // enquanto a visão está aberta, a batalha não troca de aba
  aba3.addEventListener("click", () => { if (!ligada) ligar(); });
  for (const [id, q] of [["abaMapa", "mapa"], ["abaArena", "arena"]]) $(id).addEventListener("click", () => {
    ligada = false; caixa.hidden = true; nota.hidden = true; aba3.className = ""; abaAntes(q);
  }, true);

  const trocarCamera = q => {
    camera = q; orbita = [0, .35]; teclas.clear();
    caixa.querySelectorAll("[data-cam]").forEach(b => { b.className = b.dataset.cam === q ? "" : "sec"; });
    if (q === "voar") tela.focus();
  };
  caixa.querySelectorAll("[data-cam]").forEach(b => b.addEventListener("click", () => trocarCamera(b.dataset.cam)));
  $("fpsAnt").addEventListener("click", () => { escolhida = (escolhida + moscas.length - 1) % moscas.length; });
  $("fpsProx").addEventListener("click", () => { escolhida = (escolhida + 1) % moscas.length; });
  $("fpsOlho").addEventListener("click", () => { composto = !composto; $("fpsOlho").textContent = `⬡ Olho composto: ${composto ? "ligado" : "desligado"}`; });
  $("fpsRep").addEventListener("click", () => { if (batalha && batalha.r && !batalha.tocando) tocar(batalha.r); });
  $("fpsCheia").addEventListener("click", () => { document.fullscreenElement ? document.exitFullscreen() : caixa.requestFullscreen(); });
  tela.addEventListener("keydown", e => {
    if (camera !== "voar") return;
    teclas.add(e.key.toLowerCase()); e.preventDefault();
  });
  tela.addEventListener("keyup", e => teclas.delete(e.key.toLowerCase()));
  tela.addEventListener("blur", () => teclas.clear());
  let arrasto = null;
  tela.addEventListener("pointerdown", e => { arrasto = [e.clientX, e.clientY]; tela.setPointerCapture(e.pointerId); tela.focus(); });
  tela.addEventListener("pointerup", () => { arrasto = null; });
  tela.addEventListener("pointermove", e => {
    if (!arrasto) return;
    const dx = e.clientX - arrasto[0], dy = e.clientY - arrasto[1];
    arrasto = [e.clientX, e.clientY];
    if (camera === "voar") piloto.rumo -= dx * .006;
    else orbita = [orbita[0] - dx * .007, Math.max(-.1, Math.min(1.2, orbita[1] + dy * .005))];
  });

  /* ---------- ligação com o jogo ---------- */
  const lutarAntes = lutar;
  lutar = async (de, para) => {
    if (de && para && E.moscas[de] >= 2 && E.dono[de] !== E.dono[para]) {
      const [maxA, maxD] = TAMANHO();
      preparar(de, para, Math.min(maxA, E.moscas[de] - 1), Math.max(1, Math.min(maxD, E.moscas[para])));
    }
    return lutarAntes(de, para);
  };
  const disparosAntes = disparos;
  disparos = async (...args) => {
    const r = await disparosAntes(...args);
    if (ligada && r.vivo && batalha && batalha.vivo) await new Promise(f => setTimeout(f, 2200));  // já foi mostrada ao vivo
    else if (ligada && !document.hidden) await tocar(r);
    else if (batalha) { batalha.r = r; batalha.placar = [r.a, r.d]; }
    return r;
  };
  const { batalha: batalhaAntes, novo } = Epico;
  Epico.batalha = b => {
    batalhaAntes(b);
    if (ligada && batalha) derrubar(b.atacanteVence ? 1 : -1, b.perda);
  };
  Epico.novo = () => { novo(); moscas = []; batalha = null; local = ""; if (ligada) setTimeout(parado); };
  const bombAntes = bombardear, gasAntes = lancarGas, nukeAntes = lancarNuclear;
  bombardear = async (de, para) => {
    if (ligada) { jatos.push({ t0: relogio, lado: 1, cor: JOG[E.dono[de]].cor, largou: false }); avisar(`Caça sobre ${MAPA[para].nome}!`); }
    return bombAntes(de, para);
  };
  lancarGas = async (de, para) => {
    const ok = await gasAntes(de, para);
    if (ok && ligada) { soltarNuvem(12); avisar(`Gás em ${MAPA[para].nome}!`); }
    return ok;
  };
  lancarNuclear = async (de, para) => {
    if (ligada && apocalipse() && E.nucleares[E.dono[de]] > 0 && E.dono[de] !== E.dono[para]) {
      montarLocal(para); nuke = relogio; flash = 1.6; tremor = 2; avisar(`Bomba nuclear em ${MAPA[para].nome}.`, 6);
    }
    return nukeAntes(de, para);
  };

  window.Visao = {
    ligar, preparar, tocar, aoVivo, camera: trocarCamera,
    artilharia: () => { if (ligada) [0, 1, 2].forEach(k => setTimeout(() => { estourar([(Math.random() - .5) * 12, 1.5, 12 + Math.random() * 6], "#ff9d3a", 40, 16); tremor = .6; }, k * 260)); },
    salto: () => { if (ligada) { avisar("Paraquedistas!", 4); for (let k = 0; k < 14; k++) estourar([(Math.random() - .5) * 20, 14 + Math.random() * 6, 6 + Math.random() * 10], "#ffffff", 3, 2); } },
    desligar: () => { ligada = false; caixa.hidden = true; nota.hidden = true; aba3.className = ""; },
    nuke: () => { nuke = relogio; flash = 1.6; tremor = 2; },
    estado: () => ({ ligada, moscas: moscas.length, tocando: !!(batalha && batalha.tocando), placar: batalha && batalha.placar, erro: gl.getError() }),
  };
})();
