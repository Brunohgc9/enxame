// A cidade de um país (modelos CC0 do Kenney), as moscas e as cenas do noticiário.
"use strict";
const LADO = 5, RUA = 3;
const Cidade = (() => {
  let E, raiz, fixos, cenaNo, malhas = {}, modelos = {}, tex = {};
  let predios = [], moscas = [], relogios = [], anims = [], particulas = [], emissores = [];
  let assinatura = "", tremor = 0, pais = null, tocar = () => {};
  const rnd = (a, b) => a + Math.random() * (b - a);
  const um = v => v[Math.random() * v.length | 0];

  const NOMES = [];
  for (const x of "abcdefghijklmn") NOMES.push("comercio/building-" + x);
  for (const x of "abcde") NOMES.push("comercio/building-skyscraper-" + x);
  for (const x of "abcdefghijklmnopqrstu") NOMES.push("suburbio/building-type-" + x);
  for (const x of "abcdefghijklmnopqrst") NOMES.push("industria/building-" + x);
  NOMES.push("suburbio/tree-large", "suburbio/tree-small", "ruas/road-straight", "ruas/road-crossroad");

  async function iniciar(motor, som) {
    E = motor; tocar = som;
    raiz = new No(); fixos = raiz.add(new No()); cenaNo = raiz.add(new No());
    const F = Formas;
    malhas = { esfera: E.malha(F.esfera(.5, 14, 10)), bola: E.malha(F.esfera(.5, 7, 5)), caixa: E.malha(F.caixa()), cil: E.malha(F.cilindro(1, 7)), aro: E.malha(F.aro(1, .07)) };
    malhas.corpo = E.malha(corpo());
    malhas.grama = E.malha(F.chao(90, 34)); malhas.piso = E.malha(F.chao(LADO * 2 + 1.5, 6)); malhas.anel = E.malha(F.chao(LADO * 2 + 2.7, 8));
    for (const n of ["grama", "calcada", "asfalto"]) tex[n] = E.textura("ph/" + n + ".jpg", true);
    await E.carregarCeus({ dia: "ph/dia.hdr", nublado: "ph/nublado.hdr", tarde: "ph/tarde.hdr" });
    malhas.asa = E.malha(F.juntar([[F.esfera(.5, 10, 6), [1, 1, 1], [.62, 0, -.45], [1.35, .03, .62], [0, -.55, 0]]]));
    await Promise.all(NOMES.map(async n => { modelos[n] = await E.glb("modelos/" + n + ".glb"); }));
    return raiz;
  }

  // uma mosca inteira numa malha só; a cor do país vai nas peças separadas
  function corpo() {
    const F = Formas, e = F.esfera(.5, 9, 7), c = F.cilindro(1, 5);
    const marrom = [.55, .36, .18], escuro = [.23, .15, .09], olho = [.72, .14, .12];
    const p = [[e, marrom, [0, 0, 0], [.9, .85, 1]], [e, escuro, [0, -.04, -.78], [.85, .75, 1.25], [-.2, 0, 0]],
      [e, marrom, [0, -.02, -.62], [.88, .78, .12]], [e, marrom, [0, -.07, -.92], [.78, .68, .12]], [e, marrom, [0, .12, .62], [.76, .76, .76]],
      [c, escuro, [0, -.14, .92], [.06, .34, .06], [.9, 0, 0]]];
    for (const l of [-1, 1]) {
      p.push([e, olho, [.24 * l, .2, .74], [.43, .5, .43]], [c, escuro, [.1 * l, .52, .82], [.015, .3, .015], [.7, 0, -.35 * l]]);
      for (let k = 0; k < 3; k++) p.push([c, escuro, [.42 * l, -.48, .28 - .34 * k], [.04, .62, .04], [0, 0, .7 * l]]);
    }
    return F.juntar(p);
  }

  function peca(pai, malha, cor, p, s = [1, 1, 1], r = [0, 0, 0]) {
    const n = pai.add(new No(malhas[malha], cor));
    n.pos(...p); n.esc(...s); n.rot(...r);
    return n;
  }

  // papel: "civil", "soldada" ou "ancora"
  function mosca(cor, papel = "civil") {
    const m = new No();
    m.add(new No(malhas.corpo));
    if (papel === "soldada") {
      peca(m, "esfera", cor, [0, .42, .62], [.8, .42, .8]);
      peca(m, "esfera", cor, [0, .12, -.05], [1.02, .7, .8]);
    } else if (papel === "ancora") {
      peca(m, "esfera", hex("#27375c"), [0, -.12, .05], [1.02, .8, .9]);
      peca(m, "caixa", cor, [0, -.22, .52], [.16, .4, .06], [-.35, 0, 0]);
    } else peca(m, "esfera", cor, [0, .45, -.02], [.64, .14, .64]);
    m.asas = [-1, 1].map(l => {
      const a = peca(m, "asa", [.86, .93, 1, .5], [.2 * l, .38, -.05], [l, 1, 1]);
      a.lado = l; a.luz = .4;
      return a;
    });
    m.fase = rnd(0, 7); m.voando = true; m.vel = .6; m.raio = 0; m.alvo = [0, 0, 0];
    return m;
  }

  function moverMosca(m, dt) {
    m.fase += dt * (m.voando ? 46 : 9);
    for (const a of m.asas) a.r[2] = a.lado * (Math.sin(m.fase) * (m.voando ? .7 : .06) + .12);
    if (m.morta) {
      m.queda = (m.queda || 0) + dt * 4;
      m.p[1] = Math.max(.05, m.p[1] - m.queda * dt);
      if (m.p[1] > .06) { m.r[0] += dt * 9; m.r[2] += dt * 5; } else { m.voando = false; m.r[0] = 0; m.r[2] = Math.PI; }
      return;
    }
    if (!m.raio) return;
    const d = [m.alvo[0] - m.p[0], m.alvo[1] - m.p[1], m.alvo[2] - m.p[2]], l = Math.hypot(...d);
    if (l < .15) m.alvo = [rnd(-m.raio, m.raio), m.voando ? rnd(.5, 2.2) : m.p[1], rnd(-m.raio, m.raio)];
    else {
      for (let k = 0; k < 3; k++) m.p[k] += d[k] / l * m.vel * dt;
      if (Math.hypot(d[0], d[2]) > .05) {
        let q = Math.atan2(d[0], d[2]) - m.r[1];
        q = Math.atan2(Math.sin(q), Math.cos(q));
        m.r[1] += q * Math.min(1, 6 * dt);
      }
    }
  }

  function modelo(pai, nome, x, z, largura, giro = 0) {
    const d = modelos[nome];
    const dx = d.max[0] - d.min[0], dz = d.max[2] - d.min[2];
    const k = largura / Math.max(dx, dz, .01);
    const suporte = pai.add(new No());
    suporte.pos(x, 0, z); suporte.r[1] = giro;
    const n = suporte.add(new No(d.malha));
    n.tex = d.tex; n.esc(k);
    n.pos(-(d.min[0] + dx / 2) * k, -d.min[1] * k, -(d.min[2] + dz / 2) * k);
    suporte.corpo = n;
    return suporte;
  }

  function sorteador(semente) {
    let s = semente % 2147483646 + 1;
    return () => (s = s * 48271 % 2147483647) / 2147483647;
  }

  function predioDe(r, estilo, dist) {
    const um_ = (p, letras) => p + letras[r() * letras.length | 0];
    if (estilo === "mista") estilo = dist > 1.6 ? ["torres", "casas", "fabricas"][r() * 3 | 0] : "torres";
    if (estilo === "torres") return dist < 2.6 && r() < .7 ? um_("comercio/building-skyscraper-", "abcde") : um_("comercio/building-", "abcdefghijklmn");
    if (estilo === "casas") return dist < 1.6 ? um_("comercio/building-", "abcdefgh") : um_("suburbio/building-type-", "abcdefghijklmnopqrstu");
    return um_("industria/building-", "abcdefghijklmnopqrst");
  }

  // monta a cidade de novo só quando algo visível muda
  function montar(p, indice, emGuerra, forcar = false) {
    const nova = [indice, p.estilo, p.cor, p.moscas / 90 | 0, p.ruina * 5 | 0, p.radioativo > 0, emGuerra].join("|");
    pais = p;
    if (nova === assinatura && !forcar) return;
    assinatura = nova;
    fixos.esvaziar(); predios = []; moscas = [];
    emissores = emissores.filter(e => e.pai !== fixos);
    const r = sorteador(indice * 977 + p.estilo.length * 31 + 5), cor = hex(p.cor);
    peca(fixos, "grama", p.radioativo ? [.8, .95, .45, 1] : [.78, 1, .7, 1], [0, -.03, 0]).tex = tex.grama;
    peca(fixos, "anel", [1.3, 1.3, 1.3, 1], [0, -.018, 0]).tex = tex.asfalto;
    peca(fixos, "piso", misturar(cor, [1.45, 1.42, 1.35, 1], .84), [0, -.006, 0]).tex = tex.calcada;
    const lotes = [];
    for (let x = -LADO; x <= LADO; x++) for (let z = -LADO; z <= LADO; z++) {
      const rx = ((x % RUA) + RUA) % RUA === 0, rz = ((z % RUA) + RUA) % RUA === 0;
      if (rx && rz) { if (x || z) modelo(fixos, "ruas/road-crossroad", x, z, 1); }
      else if (rx || rz) modelo(fixos, "ruas/road-straight", x, z, 1, rx ? Math.PI / 2 : 0);
      else lotes.push([x, z]);
    }
    lotes.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
    const quantos = Math.max(16, Math.min(lotes.length, (p.moscas / 9 | 0) + 14));
    lotes.forEach(([x, z], k) => {
      if (k < quantos) {
        const dist = Math.hypot(x, z), n = modelo(fixos, predioDe(r, p.estilo, dist), x, z, .9, Math.PI / 2 * (r() * 4 | 0));
        predios.push(n);
      } else if (r() < .6) modelo(fixos, r() < .5 ? "suburbio/tree-large" : "suburbio/tree-small", x + r() * .4 - .2, z + r() * .4 - .2, .42);
    });
    // árvores em volta, para a cidade não acabar no nada
    for (let k = 0; k < 90; k++) {
      const a = r() * 6.283, d = 7.6 + r() * 7;
      modelo(fixos, r() < .6 ? "suburbio/tree-large" : "suburbio/tree-small", Math.cos(a) * d, Math.sin(a) * d, .3 + r() * .3);
    }
    const livres = [...predios];
    for (let k = 0; k < (predios.length * p.ruina * .7 | 0); k++) estragar(livres.splice(r() * livres.length | 0, 1)[0], r, k % 4 === 0);
    bandeira(cor);
    const gente = Math.max(6, Math.min(56, p.moscas / 14 | 0));
    for (let k = 0; k < gente; k++) {
      const soldada = emGuerra && k % 3 === 0;
      const m = mosca(cor, soldada ? "soldada" : "civil");
      m.esc(soldada ? .19 : .17); m.raio = LADO; m.voando = soldada || r() < .5;
      m.pos(rnd(-LADO, LADO), m.voando ? rnd(.6, 2) : .15, rnd(-LADO, LADO));
      m.alvo = m.p.slice(); m.vel = m.voando ? .9 : .3;
      fixos.add(m); moscas.push(m);
    }
    if (p.radioativo) emissor(fixos, { p: [0, .2, 0], area: [LADO, .1, LADO], cor: [.55, 1, .3, .8], porSeg: 30, tam: .08, vida: 3, vel: .15, grav: .08 });
  }

  function bandeira(cor) {
    peca(fixos, "caixa", hex("#d8d2c0"), [0, .03, 0], [1, .08, 1]);
    peca(fixos, "cil", hex("#3a3a3a"), [0, 1.35, 0], [.03, 2.7, .03]);
    const pano = peca(fixos, "caixa", cor, [.42, 2.45, 0], [.8, .46, .03]);
    anims.push({ no: fixos, t: 0, dur: 1e9, f: (k, t) => { pano.r[1] = Math.sin(t * 3) * .25; } });
  }

  function estragar(n, r, fogo) {
    n.corpo.cor = [.2, .17, .15, 1]; n.s[1] = .25 + r() * .45; n.r[2] = r() * .36 - .18;
    if (fogo) fumaca(fixos, [n.p[0], .5, n.p[2]]);
  }

  // ---------- partículas ----------
  function soltar(pai, p, cor, tam, vida, vel, grav, cima) {
    if (particulas.length > 650) return;
    const n = peca(pai, "bola", cor, p, [tam, tam, tam]);
    n.luz = 0; n.semSombra = true;
    const a = rnd(0, 6.283), e = cima ? rnd(1.1, 1.57) : Math.asin(rnd(-.2, 1)), v = vel * rnd(.4, 1);
    particulas.push({ n, v: [Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v, Math.sin(a) * Math.cos(e) * v], t: 0, vida: vida * rnd(.7, 1.1), grav, a: cor[3], tam });
  }
  const jato = (pai, p, cor, n, tam, vida, vel, grav = -2.5) => { for (let k = 0; k < n; k++) soltar(pai, p, cor, tam * rnd(.5, 1.3), vida, vel, grav); };
  const emissor = (pai, o) => emissores.push({ pai, acum: 0, ...o });
  function fumaca(pai, p) {
    emissor(pai, { p, area: [.1, 0, .1], cor: [.24, .22, .21, .5], porSeg: 6, tam: .22, vida: 2.4, vel: .55, grav: .4, cima: true });
    emissor(pai, { p: [p[0], p[1] - .2, p[2]], area: [.12, 0, .12], cor: [1, .52, .1, .9], porSeg: 12, tam: .12, vida: .6, vel: .6, grav: .5, cima: true });
  }

  function explodir(p, k = 1) {
    jato(cenaNo, p, [1, .62, .15, .95], 22 * k | 0, .18 * k, .8, 2.6 * k);
    jato(cenaNo, p, [.22, .2, .18, .7], 10 * k | 0, .3 * k, 1.6, 1.2 * k, .2);
    tremor = Math.max(tremor, .08 * k);
    tocar("explosao");
  }

  // ---------- tempo das cenas ----------
  const depois = (seg, f) => relogios.push({ t: seg, f });
  const animar = (dur, f, fim, no = cenaNo) => anims.push({ no, t: 0, dur, f, fim });
  const suave = k => k * k * (3 - 2 * k);
  function mover(n, para, dur, fim) {
    const de = n.p.slice();
    animar(dur, k => { const s = suave(k); for (let i = 0; i < 3; i++) n.p[i] = de[i] + (para[i] - de[i]) * s; }, fim);
  }
  function bicho(cor, papel, p, esc, destino, dur) {
    const m = mosca(cor, papel);
    m.pos(...p); m.esc(esc);
    m.r[1] = Math.atan2(destino[0] - p[0], destino[2] - p[2]);
    cenaNo.add(m);
    mover(m, destino, dur, () => { if (papel === "soldada" && !m.morta) { m.raio = 3; m.vel = 1.5; m.alvo = m.p.slice(); } });
    return m;
  }

  function caca(cor, de, para, dur, alvo, quando, grande = false) {
    const j = cenaNo.add(new No()), c = misturar(cor, [0, 0, 0, 1], .3);
    peca(j, "esfera", c, [0, 0, 0], [.22, .18, 1]);
    peca(j, "esfera", c, [0, 0, -.05], [1.1, .04, .3]);
    peca(j, "esfera", c, [0, .12, -.42], [.04, .3, .22]);
    j.pos(...de); j.r[1] = Math.atan2(para[0] - de[0], para[2] - de[2]);
    animar(dur, k => { for (let i = 0; i < 3; i++) j.p[i] = de[i] + (para[i] - de[i]) * k; }, () => j.tirar());
    if (!alvo) return;
    depois(quando, () => {
      const f = grande ? 2.4 : 1;
      const b = peca(cenaNo, "esfera", hex("#1d1d1d"), [alvo[0], de[1], alvo[2]], [.16 * f, .36 * f, .16 * f]);
      animar(grande ? 1.1 : .65, k => { b.p[1] = de[1] + (alvo[1] - de[1]) * k * k; }, () => { b.tirar(); grande ? cogumelo(alvo) : explodir(alvo, .9); });
    });
  }

  function cogumelo(pos) {
    tocar("bomba"); tremor = .5;
    const bola = (p, cor, t, luz = 0) => { const n = peca(cenaNo, "esfera", cor, p, [t, t, t]); n.luz = luz; n.semSombra = true; return n; };
    const clarao = bola([pos[0], .8, pos[2]], [1, .97, .82, .95], .4);
    animar(1.8, k => { clarao.esc(.4 + 13 * Math.min(1, k * 3)); clarao.cor[3] = .95 * (1 - k); }, () => clarao.tirar());
    const escurecer = (n, de, para) => animar(4, k => { n.cor = misturar(de, para, k); });
    for (let k = 0; k < 12; k++) {
      const b = bola([pos[0] + rnd(-.2, .2), .2, pos[2] + rnd(-.2, .2)], [.86, .42, .14, .96], .6);
      animar(1.6 + k * .08, t => { b.p[1] = .2 + (.2 + k * .28) * (1 - (1 - t) * (1 - t)); });
      escurecer(b, [.86, .42, .14, .96], [.26, .22, .2, .9]);
    }
    for (let k = 0; k < 28; k++) {
      const a = k * 2.39996, r = Math.sqrt(k / 28) * 1.9, b = bola([pos[0], .4, pos[2]], [1, .56, .16, .96], .85);
      const fim = [pos[0] + Math.cos(a) * r, 3.8 - r * .36, pos[2] + Math.sin(a) * r];
      animar(2.4, t => { const s = 1 - (1 - t) * (1 - t); b.pos(pos[0] + (fim[0] - pos[0]) * s, .4 + (fim[1] - .4) * s, pos[2] + (fim[2] - pos[2]) * s); b.esc(.5 + .6 * s); });
      escurecer(b, [1, .56, .16, .96], [.32, .26, .23, .9]);
    }
    const onda = peca(cenaNo, "aro", [1, .95, .85, .85], [pos[0], .2, pos[2]]);
    onda.luz = 0; onda.semSombra = true;
    animar(1.9, k => { onda.esc(.3 + 9 * k, 1, .3 + 9 * k); onda.cor[3] = .85 * (1 - k); }, () => onda.tirar());
    for (const n of predios) depois(Math.hypot(n.p[0] - pos[0], n.p[2] - pos[2]) * .18, () => {
      n.corpo.cor = [.16, .14, .12, 1];
      const alto = rnd(.12, .4), torto = rnd(-.3, .3), de = n.s[1];
      animar(.6, k => { n.s[1] = de + (alto - de) * k; n.r[2] = torto * k; }, null, fixos);
    });
    for (const m of moscas) if (Math.random() < .75) m.morta = true;
  }

  function limparCena() {
    cenaNo.esvaziar(); relogios = [];
    anims = anims.filter(a => a.no !== cenaNo);
    emissores = emissores.filter(e => e.pai !== cenaNo);
    particulas = particulas.filter(p => !p.n.morto);
  }

  function encenar(tipo, cor, outra) {
    limparCena();
    const sorteio = (y = 0) => [rnd(-3.5, 3.5), y, rnd(-3.5, 3.5)];
    if (["batalha", "queda", "declaracao"].includes(tipo)) {
      tocar("alarme"); tocar("zumbido");
      const a = [], d = [];
      for (let k = 0; k < 14; k++) a.push(bicho(outra, "soldada", [rnd(-9, -7), rnd(1.2, 3), rnd(-4, 4)], .27, [rnd(-2.5, .5), rnd(1, 2.6), rnd(-3, 3)], rnd(1.6, 2.6)));
      for (let k = 0; k < 11; k++) d.push(bicho(cor, "soldada", [rnd(1, 4), .2, rnd(-3, 3)], .27, [rnd(-.5, 2.5), rnd(1, 2.6), rnd(-3, 3)], rnd(.8, 1.8)));
      for (let k = 0; k < 13; k++) depois(2.1 + k * .38, () => {
        const vivos = (Math.random() < .55 ? a : d).filter(m => !m.morta);
        if (vivos.length > 2) { const m = um(vivos); explodir(m.p.slice(), .4); m.morta = true; }
      });
      for (let k = 0; k < 3; k++) caca(outra, [-11, 4.2, -3 + k * 3], [11, 4.2, -2 + k * 2], 3.4, sorteio(.2), 1 + k * .7);
    } else if (tipo === "bombardeio") {
      tocar("alarme");
      for (let k = 0; k < 5; k++) caca(outra, [-12 - k, 4.5, -3 + k * 1.5], [12, 4.5, -3 + k * 1.5], 4.2, sorteio(.2), 1.4 + k * .35);
    } else if (tipo === "bomba") {
      tocar("alarme");
      caca(outra, [-13, 6, 0], [13, 6, 0], 4.2, [.6, .2, .4], 1.8, true);
    } else if (["festa", "eleicao", "nascimento", "obra"].includes(tipo)) {
      tocar("festa");
      for (let k = 0; k < 7; k++) depois(k * .6, () => jato(cenaNo, sorteio(rnd(2.4, 3.8)), um([cor, hex("#ffd35c"), [1, 1, 1, 1], outra]), 30, .1, 1.3, 2.2, -1.5));
      if (tipo === "eleicao") {
        peca(cenaNo, "caixa", hex("#e9e2cf"), [1.2, .4, 1.2], [.7, .8, .5]);
        for (let k = 0; k < 8; k++) bicho(cor, "civil", [5, .16, 1.2 + k * .06], .2, [1.7 + k * .42, .16, 1.2], 2);
      }
      if (tipo === "nascimento") for (let k = 0; k < 16; k++) {
        const l = peca(cenaNo, "esfera", hex("#f1ead2"), [rnd(-1.4, 1.4), .14, rnd(.8, 2.4)], [.13, .13, .3]);
        const f = rnd(0, 6);
        animar(8, (q, t) => { l.s[2] = .3 + .07 * Math.sin(t * 7 + f); });
      }
      if (tipo === "obra") {
        peca(cenaNo, "caixa", hex("#e0a012"), [2, 1.4, 2], [.12, 2.8, .12]);
        const b = peca(cenaNo, "caixa", hex("#e0a012"), [2, 2.8, 2], [2, .1, .1]);
        animar(9, (q, t) => { b.r[1] = t * 1.6; });
      }
    } else if (tipo === "protesto" || tipo === "golpe") {
      tocar("zumbido");
      for (let k = 0; k < 34; k++) {
        const x = (k % 9) * .36 - 1.4, z = .9 + (k / 9 | 0) * .36;
        const m = bicho(cor, tipo === "golpe" ? "soldada" : "civil", [x, .16, z + 4], .2, [x, .16, z], 2.4);
        if (k % 4 === 0) {
          peca(m, "cil", hex("#5a3d1e"), [0, 1, 0], [.04, 1.6, .04]);
          peca(m, "caixa", hex("#f3eedd"), [0, 2, 0], [1.5, .85, .08]);
        }
      }
    } else if (tipo === "desfile") {
      tocar("alarme");
      for (let k = 0; k < 6; k++) {
        const b = cenaNo.add(new No());
        peca(b, "esfera", misturar(cor, [0, 0, 0, 1], .45), [0, .22, 0], [.55, .38, .75]);
        peca(b, "cil", hex("#222222"), [0, .34, .45], [.035, .5, .035], [Math.PI / 2, 0, 0]);
        b.pos(-6 - k * .9, 0, 3); b.r[1] = Math.PI / 2;
        animar(9, q => { b.p[0] = -6 - k * .9 + 13 * q; });
      }
      for (let k = 0; k < 9; k++) caca(cor, [-11 - Math.abs(k - 4) * .5, 4, (k - 4) * .55], [11, 4, (k - 4) * .55], 5);
    } else if (tipo === "incendio") {
      tocar("alarme");
      for (let k = 0; k < 6; k++) fumaca(cenaNo, sorteio(.8));
    } else if (tipo === "enchente" || tipo === "seca") {
      const agua = tipo === "enchente";
      const l = peca(cenaNo, "caixa", agua ? [.2, .45, .75, .65] : [.78, .56, .2, .3], [0, -.2, 0], [14, .1, 14]);
      mover(l, [0, agua ? .28 : .08, 0], 4);
      if (agua) emissor(cenaNo, { p: [0, 5, 0], area: [6, .2, 6], cor: [.72, .82, 1, .6], porSeg: 150, tam: .04, vida: .8, vel: .1, grav: -9 });
    } else if (tipo === "doenca") {
      tocar("alarme");
      emissor(cenaNo, { p: [0, .6, 0], area: [4, .3, 4], cor: [.6, .75, .2, .35], porSeg: 26, tam: .28, vida: 3, vel: .3, grav: .1 });
      for (const m of moscas) if (Math.random() < .18) m.morta = true;
    } else if (tipo === "laboratorio" || tipo === "espia") {
      const c = peca(cenaNo, "esfera", [.5, .85, 1, .4], [1.3, .1, 1.3], [2.2, 2.2, 2.2]);
      c.luz = .3;
      animar(9, (q, t) => c.esc(2.4 + .2 * Math.sin(t * 4.5)));
      bicho(tipo === "espia" ? outra : cor, "civil", [5, .5, 5], .5, [1.3, .4, 1.3], 4);
    } else if (tipo === "cometa") {
      const c = peca(cenaNo, "esfera", [1, .95, .7, 1], [-10, 6, -4], [.35, .35, .35]);
      c.luz = 0;
      animar(7, k => { c.p[0] = -10 + 20 * k; c.p[1] = 6 - 2 * k; jato(cenaNo, c.p.slice(), [.8, .9, 1, .5], 1, .18, 1.4, .1, 0); });
    } else if (tipo === "refugiadas") {
      for (let k = 0; k < 30; k++) { const z = rnd(-.4, .4); bicho(cor, "civil", [rnd(-1, 1), .16, z], .2, [8 + rnd(0, 2), .16, z], rnd(5, 9)); }
    }
  }

  // a câmera atrás da cabeça de uma mosca em voo (só durante as cenas com soldadas)
  let guia = null;
  function olhos() {
    if (!guia || guia.morta || guia.morto) guia = cenaNo.filhos.find(n => n.asas && !n.morta) || moscas.find(m => m.voando && !m.morta);
    if (!guia) return null;
    const s = Math.sin(guia.r[1]), c = Math.cos(guia.r[1]), p = guia.p;
    return { olho: [p[0] - s * .75, p[1] + .42, p[2] - c * .75], alvo: [p[0] + s * 2.5, p[1] - .25, p[2] + c * 2.5], fov: 1.25 };
  }

  function passo(dt) {
    tremor = Math.max(0, tremor - dt * .12);
    for (const m of moscas) moverMosca(m, dt);
    for (const n of cenaNo.filhos) if (n.asas) moverMosca(n, dt);
    for (const r of relogios.filter(r => (r.t -= dt) <= 0)) { relogios.splice(relogios.indexOf(r), 1); r.f(); }
    for (const a of [...anims]) {
      a.t += dt;
      a.f(Math.min(1, a.t / a.dur), a.t);
      if (a.t >= a.dur || a.no.morto) { const i = anims.indexOf(a); if (i >= 0) anims.splice(i, 1); a.fim && a.fim(); }
    }
    for (const e of emissores) {
      e.acum += dt * e.porSeg;
      for (; e.acum >= 1; e.acum--)
        soltar(e.pai, [e.p[0] + rnd(-e.area[0], e.area[0]), e.p[1] + rnd(-e.area[1], e.area[1]), e.p[2] + rnd(-e.area[2], e.area[2])], e.cor.slice(), e.tam * rnd(.5, 1.2), e.vida, e.vel, e.grav, e.cima);
    }
    particulas = particulas.filter(q => {
      q.t += dt;
      if (q.t >= q.vida || q.n.morto) { q.n.tirar(); return false; }
      q.v[1] += q.grav * dt;
      for (let i = 0; i < 3; i++) q.n.p[i] += q.v[i] * dt;
      q.n.cor[3] = q.a * (1 - q.t / q.vida);
      return true;
    });
  }

  return { iniciar, montar, encenar, limparCena, passo, mosca, moverMosca, peca, olhos, get tremor() { return tremor; } };
})();
