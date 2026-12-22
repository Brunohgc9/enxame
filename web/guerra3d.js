/* A guerra em 3D por cima do planeta: tropas, enxames, caças, nuclear, gás, besouros, paraquedistas e bandeiras.
   Só acrescenta imagem: cada função do jogo continua sendo chamada e devolve o mesmo resultado. */
addEventListener("tv3d", () => {
  const T = window.TV3D, { motor, No, M4, Formas, hex, R } = T;
  const raiz = T.efeitos.add(new No()), fixos = raiz.add(new No()), soltos = raiz.add(new No());
  let acoes = [], tempo = 0;  // acoes: funções (dt) que devolvem false quando acabam

  /* ---------- malhas (feitas uma vez e reaproveitadas) ---------- */
  const esf = Formas.esfera(.5, 8, 6), cil = Formas.cilindro(.5, 8), cx = Formas.caixa(), aro = Formas.aro(1, .09);
  const B = [1, 1, 1], P = [.08, .08, .08], juntar = p => motor.malha(Formas.juntar(p));
  const M = {
    bola: motor.malha(esf), aro: motor.malha(aro), caixa: motor.malha(cx), cil: motor.malha(cil),
    // mosca: nariz para +y, costas para +z
    corpo: juntar([[esf, B, [0, 0, 0], [.55, .6, .5]], [esf, [.7, .7, .7], [0, -.45, 0], [.48, .7, .42]], [esf, B, [0, .4, .04], [.4, .36, .34]],
      [esf, P, [-.16, .5, .1], [.22, .22, .22]], [esf, P, [.16, .5, .1], [.22, .22, .22]]]),
    asas: juntar([[esf, B, [-.55, -.2, .42], [.85, .5, .05], [0, .5, .25]], [esf, B, [.55, -.2, .42], [.85, .5, .05], [0, -.5, -.25]]]),
    caca: juntar([[esf, B, [0, 0, 0], [.28, 1.5, .26]], [cx, B, [0, -.1, 0], [1.5, .34, .05]], [cx, B, [0, -.62, 0], [.7, .22, .05]], [cx, B, [0, -.62, .18], [.05, .26, .34]], [esf, P, [0, .35, .12], [.18, .36, .14]]]),
    besouro: juntar([[esf, B, [0, -.12, .12], [.85, 1, .55]], [cx, P, [0, -.15, .4], [.04, .9, .04]], [esf, [.5, .5, .5], [0, .45, .08], [.5, .42, .36]],
      [cil, P, [0, .78, .1], [.09, .45, .09]], ...[-1, 1].flatMap(s => [-.4, 0, .4].map(y => [cx, P, [s * .48, y - .1, -.02], [.28, .07, .07]]))]),
    bandeira: juntar([[cil, [.95, .95, .9], [0, 0, .5], [.07, 1, .07], [Math.PI / 2, 0, 0]], [esf, [1, .85, .2], [0, 0, 1.02], [.16, .16, .16]]]),
    pano: juntar([[cx, B, [.32, 0, 0], [.6, .05, .36]]]),
    paraquedas: juntar([[esf, B, [0, 0, .75], [1.1, 1.1, .55]], [cx, P, [-.22, 0, .36], [.03, .03, .75], [0, .6, 0]], [cx, P, [.22, 0, .36], [.03, .03, .75], [0, -.6, 0]]]),
  };

  const no = (pai, malha, cor, s = 1, luz = .45) => {
    const n = pai.add(new No(malha, cor)); n.semSombra = true; n.luz = luz; n.esc(s); return n;
  };
  const corDe = j => hex(JOG[j].cor);
  const escura = j => corDe(j).map((v, i) => i < 3 ? v * .5 : v);
  // assenta um nó no chão do ponto p: x = leste, y = norte, z = para cima
  const assentar = (n, p, rumo = 0) => {
    const r = Math.hypot(...p);
    n.pos(...p).rot(-Math.asin(p[1] / r), Math.atan2(p[0], p[2]), rumo); return n;
  };
  const local = (t, x, y, alto) => {  // ponto a (x leste, y norte, alto) do centro do território
    const m = M4.compor(T.ponto(t, R), [-Math.asin(T.ponto(t, 1)[1]), Math.atan2(T.ponto(t, 1)[0], T.ponto(t, 1)[2]), 0], [1, 1, 1]);
    return [0, 1, 2].map(i => m[12 + i] + m[i] * x + m[4 + i] * y + m[8 + i] * alto);
  };
  const rumoPara = (p, q) => {  // para onde o nariz aponta ao ir de p até q
    const lon = Math.atan2(p[0], p[2]), lat = Math.asin(p[1] / Math.hypot(...p)), d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const leste = d[0] * Math.cos(lon) - d[2] * Math.sin(lon);
    const norte = -d[0] * Math.sin(lon) * Math.sin(lat) + d[1] * Math.cos(lat) - d[2] * Math.cos(lon) * Math.sin(lat);
    return Math.atan2(-leste, norte);
  };
  const arco = (a, b, k, altura) => {  // ponto k (0..1) do arco entre os vetores unitários a e b
    const ang = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) || .001, s = Math.sin(ang);
    const c1 = Math.sin((1 - k) * ang) / s, c2 = Math.sin(k * ang) / s, r = R + .2 + Math.sin(k * Math.PI) * altura * (.4 + ang * .5);
    return [0, 1, 2].map(i => (a[i] * c1 + b[i] * c2) * r);
  };
  const mosca = (pai, j, s) => {
    const n = no(pai, M.corpo, escura(j), s);
    n.asas = no(n, M.asas, [.92, .97, 1, .8], 1, .15);
    return n;
  };
  const bater = (m, fase) => m.asas.esc(1, 1, .25 + Math.abs(Math.sin(tempo * 28 + fase)) * 1.3);
  const visto = () => E && !T.plano && !document.hidden && soltos.filhos.length < 160;
  const tela2 = (t, f) => { try { if (visto() && t) f(); } catch (e) { console.warn("guerra3d", e); } };

  /* ---------- o que fica no território (lido do estado do jogo) ---------- */
  const lugares = {};
  for (const t in MAPA) {
    const g = fixos.add(new No());
    lugares[t] = { g, moscas: [], dono: null, chave: "", extras: g.add(new No()), radio: null, gas: null, flag: null, fase: Math.random() * 6 };
  }
  let partidaVista = null;

  function conferir() {
    if (partidaVista !== E.dono) {  // partida nova: bandeiras não contam
      partidaVista = E.dono;
      for (const l of Object.values(lugares)) { l.dono = null; l.flag?.tirar(); l.flag = null; }
    }
    for (const t in MAPA) {
      const l = lugares[t], j = E.dono[t];
      if (l.dono !== j) {
        if (l.dono !== null) fincar(t, l, j);
        l.dono = j;
        for (const m of l.moscas) m.tirar();
        l.moscas = []; l.chave = "";
      }
      const quantas = Math.max(0, Math.min(5, Math.ceil(E.moscas[t] / 2)));
      while (l.moscas.length > quantas) l.moscas.pop().tirar();
      while (l.moscas.length < quantas) l.moscas.push(mosca(l.g, j, .11));

      const u = window.Guerra?.unidades?.(t) || {};
      const chave = [j, u.tanque, u.artilha, u.salto, u.forte, u.medica, E.caca[t] > 0, E.oper[t] > 0].join();
      if (l.chave !== chave) {
        l.chave = chave; l.extras.esvaziar(); l.jato = null;
        const em = (x, y, z, malha, cor, s) => assentar(no(l.extras, malha, cor, s), local(t, x, y, z));
        for (let k = 0; k < Math.min(2, u.tanque || 0); k++) em(.26 - k * .24, -.27, .06, M.besouro, escura(j), .22);
        if (u.artilha) { const c = em(-.3, -.2, .08, M.cil, [.15, .15, .15, 1], 1); c.esc(.07, .26, .07); em(-.3, -.2, .04, M.bola, corDe(j), .13); }
        if (u.salto) em(-.3, .12, .04, M.paraquedas, corDe(j), .17);
        if (u.forte) em(0, 0, .04, M.aro, [.85, .82, .72, 1], .36);
        if (u.medica) { em(.33, -.02, .07, M.caixa, [1, 1, 1, 1], 1).esc(.14, .05, .05); em(.33, -.02, .07, M.caixa, [1, 1, 1, 1], 1).esc(.05, .14, .05); }
        if (E.caca[t] > 0) l.jato = no(l.extras, M.caca, escura(j), .17);
      }

      if (E.radio[t] && !l.radio) {
        l.radio = l.g.add(new No());
        l.radio.aro = assentar(no(l.radio, M.aro, [.6, 1, .2, .9], .5, 0), local(t, 0, 0, .05));
        l.radio.disco = assentar(no(l.radio, M.bola, [.5, 1, .15, .28], 1, 0), local(t, 0, 0, .02));
      } else if (!E.radio[t] && l.radio) { l.radio.tirar(); l.radio = null; }

      if (E.gas[t] > 0 && !l.gas) {
        l.gas = l.g.add(new No());
        for (let k = 0; k < 6; k++) no(l.gas, M.bola, [.62, .82, .2, .3], .3, .2);
      } else if (!(E.gas[t] > 0) && l.gas) { l.gas.tirar(); l.gas = null; }
    }
  }

  function fincar(t, l, j) {
    l.flag?.tirar();
    const f = l.flag = assentar(no(l.g, M.bandeira, [1, 1, 1, 1], .55, .3), local(t, .2, .15, 0));
    const pano = no(f, M.pano, corDe(j), 1, .25);
    let idade = 0;
    acoes.push(dt => {
      idade += dt;
      if (l.flag !== f) return false;
      pano.pos(0, 0, .15 + Math.min(1, idade / 1.2) * .65).rot(0, 0, Math.sin(tempo * 5) * .35);
      if (idade > 45) { f.tirar(); l.flag = null; return false; }
      return true;
    });
  }

  /* ---------- efeitos soltos ---------- */
  function fumaca(p, cor, n, forca, dur, tam) {
    for (let k = 0; k < n; k++) {
      const b = no(soltos, M.bola, cor, tam, 0), v = p.map(c => c / R * Math.random() * forca + (Math.random() - .5) * forca);
      let t = 0;
      acoes.push(dt => {
        t += dt / dur;
        if (t >= 1) { b.tirar(); return false; }
        b.pos(p[0] + v[0] * t, p[1] + v[1] * t, p[2] + v[2] * t).esc(tam * (1 + t)); b.cor[3] = cor[3] * (1 - t);
        return true;
      });
    }
  }

  // enxames: voam em arco, brigam em cima do alvo até o jogo decidir, e o lado vencido cai
  function enxame(de, para, promessa) {
    const ja = E.dono[de], jd = E.dono[para], antesD = E.moscas[para], antesA = E.moscas[de];
    const na = Math.max(2, Math.min(16, antesA - 1)), nd = Math.max(1, Math.min(12, antesD));
    const a = T.ponto(de, 1), b = T.ponto(para, 1), g = soltos.add(new No()), bichos = [];
    for (let k = 0; k < na + nd; k++) {
      const atacante = k < na, m = mosca(g, atacante ? ja : jd, .19);
      bichos.push({ m, atacante, i: k, atraso: atacante ? k * .06 : 0, fase: Math.random() * 6.3, raio: .15 + Math.random() * .45, antes: local(para, 0, 0, .2) });
    }
    let t = 0, fim = null, caindo = 0;
    promessa.then(() => fim = { venceAtaque: E.dono[para] === ja || E.moscas[para] < antesD }, () => fim = { venceAtaque: false });
    acoes.push(dt => {
      t += dt;
      if (fim && t > 2.6) caindo += dt;
      if (t > 45 || caindo > 1.3) { g.tirar(); return false; }
      for (const x of bichos) {
        const k = x.atacante ? Math.max(0, Math.min(1, (t - x.atraso) / 1.5)) : 1;
        const gira = tempo * (x.atacante ? 4 : -3.4) + x.fase;
        let p;
        if (k < 1) {
          p = arco(a, b, k, 1);
          p[0] += Math.cos(gira * 2) * .12; p[1] += Math.sin(gira * 3) * .12; p[2] += Math.sin(gira * 2) * .12;
        } else p = local(para, Math.cos(gira) * x.raio, Math.sin(gira * 1.3) * x.raio, .45 + Math.sin(gira * 2.1) * .2);
        const perdeu = caindo && x.atacante !== fim.venceAtaque && x.i % 3 !== 0;
        if (perdeu) p = p.map(c => c * (1 - caindo * .07));
        assentar(x.m, p, rumoPara(x.antes, p) + (perdeu ? caindo * 14 : 0));
        x.antes = p; bater(x.m, x.fase);
        x.m.visivel = !(x.atacante && t < x.atraso);
      }
      if (t > 1.5 && !caindo && Math.random() < dt * 7) fumaca(local(para, (Math.random() - .5) * .6, (Math.random() - .5) * .6, .35), [1, .65, .15, .9], 1, .12, .5, .09);
      return true;
    });
  }

  function viagem(de, para, malha, cor, tam, dur, altura, chegar) {
    const a = T.ponto(de, 1), b = T.ponto(para, 1), n = no(soltos, malha, cor, tam);
    let t = 0, antes = arco(a, b, 0, altura);
    acoes.push(dt => {
      t += dt / dur;
      if (t >= 1) { n.tirar(); chegar?.(); return false; }
      const p = arco(a, b, t, altura);
      assentar(n, p, rumoPara(antes, p)); antes = p;
      if (Math.random() < dt * 14) fumaca(p, [.85, .85, .85, .5], 1, .08, .8, .08);
      return true;
    });
  }

  function cogumelo(t) {
    const g = assentar(soltos.add(new No()), T.ponto(t, R));
    const clarao = no(g, M.bola, [1, .97, .8, 1], .1, 0), haste = no(g, M.cil, [.75, .5, .35, .95], 1, .35);
    const saia = no(g, M.aro, [1, .9, .7, .9], .1, 0), chapeu = [];
    for (let k = 0; k < 11; k++) chapeu.push(no(g, M.bola, [1, .55, .15, .97], .1, .3));
    let s = 0;
    acoes.push(dt => {
      s += dt;
      if (s > 7) { g.tirar(); return false; }
      const sobe = 1 - Math.pow(1 - Math.min(1, s / 2.2), 3), some = Math.max(0, (s - 4.5) / 2.5), alto = .15 + sobe * 1.5;
      clarao.esc(.2 + Math.min(s * 4, 1.8)); clarao.cor[3] = Math.max(0, .95 - s * 1.6); clarao.visivel = s < .6;
      haste.pos(0, 0, alto / 2).rot(Math.PI / 2, 0, 0).esc(.26 * sobe + .05, alto, .26 * sobe + .05);
      saia.pos(0, 0, .08).esc(.1 + s * .9); saia.cor[3] = Math.max(0, .9 - s * .45); saia.visivel = s < 2;
      const q = Math.min(1, s / 3);  // a bola de fogo esfria até virar fumaça
      chapeu.forEach((b, k) => {
        const ang = k * Math.PI * 2 / 10, r = k === 10 ? 0 : .42 * sobe;
        b.pos(Math.cos(ang) * r, Math.sin(ang) * r, alto + (k === 10 ? .22 : 0) + some * .3).esc((k === 10 ? .85 : .55) * sobe + .1);
        b.cor[0] = 1 - q * .55; b.cor[1] = .55 - q * .12; b.cor[2] = .15 + q * .25; b.cor[3] = .97 * (1 - some);
      });
      haste.cor[3] = .95 * (1 - some);
      return true;
    });
    fumaca(T.ponto(t, R + .1), [1, .7, .25, .9], 14, 1.2, 1.6, .16);
  }

  function saltar(para, j) {
    for (let k = 0; k < 5; k++) {
      const g = soltos.add(new No()), x = (Math.random() - .5) * .9, y = (Math.random() - .5) * .9;
      no(g, M.paraquedas, k % 2 ? [1, 1, 1, 1] : corDe(j), .28);
      const m = mosca(g, j, .11);
      let t = -k * .25;
      acoes.push(dt => {
        t += dt;
        if (t > 5) { g.tirar(); return false; }
        const alto = .1 + Math.max(0, 1 - Math.max(0, t) / 3.6) * 2;
        assentar(g, local(para, x + Math.sin(t * 2 + k) * .07, y, alto)); bater(m, k);
        g.visivel = t >= 0;
        return true;
      });
    }
  }

  /* ---------- placar da batalha: uma linha rente ao topo, não recebe cliques e some sozinha ---------- */
  const placar = document.createElement("div");
  placar.id = "tvPlacar"; placar.hidden = true;
  placar.style.cssText = "position:fixed;left:50%;top:46px;transform:translateX(-50%);max-width:60vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;z-index:26;padding:0 8px;border-radius:0 0 5px 5px;background:rgba(20,18,15,.8);color:#fff;font:600 10px/12px 'Segoe UI',system-ui";
  document.body.append(placar);
  let sumir = 0;
  function mostrar(de, para, numeros, nota) {
    placar.textContent = "";
    const parte = (texto, cor) => { const e = placar.appendChild(document.createElement("span")); e.textContent = texto; if (cor) e.style.cssText = `border-bottom:2px solid ${cor}`; };
    parte("⚔ ");
    parte(MAPA[de].nome + (numeros ? " " + numeros[0] : ""), JOG[E.dono[de]].cor);
    parte(" × ");
    parte((numeros ? numeros[1] + " " : "") + MAPA[para].nome, JOG[E.dono[para]].cor);
    parte(" · " + nota);
    placar.hidden = false; sumir = 5;
  }

  /* ---------- ganchos: mesma chamada, mesmo retorno ---------- */
  const lutarAntes = lutar;
  lutar = (de, para) => {
    const vale = E && de && para && E.moscas[de] >= 2 && E.dono[de] !== E.dono[para];
    if (vale) tela2(de, () => mostrar(de, para, null, "lutando…"));
    const promessa = lutarAntes(de, para);
    if (vale) tela2(de, () => enxame(de, para, promessa));
    return promessa;
  };
  const registrarAntes = registrar;
  registrar = texto => {
    const retorno = registrarAntes(texto);
    try {
      const ts = Object.keys(MAPA), r = /^(.+?) (\d+) × (\d+) (.+?): (defesa|ataque) perde (\d+)\./.exec(texto);
      if (r) {
        const de = ts.find(t => MAPA[t].nome === r[1]), para = ts.find(t => MAPA[t].nome === r[4]);
        if (de && para) mostrar(de, para, [r[2], r[3]], `${r[5] === "defesa" ? "O ataque vence" : "A defesa vence"} · ${r[5]} perde ${r[6]}`);
      } else if (texto.startsWith("🪂")) {
        const de = ts.find(t => texto.includes(`de ${MAPA[t].nome} sobre`)), para = ts.find(t => texto.endsWith(`sobre ${MAPA[t].nome}.`));
        if (de && para) tela2(para, () => saltar(para, E.dono[de]));
      }
    } catch (e) { console.warn("guerra3d", e); }
    return retorno;
  };
  const bombaAntes = bombardear;
  bombardear = (de, para) => {
    tela2(de, () => {
      const j = E.dono[de];
      viagem(de, para, M.caca, escura(j), .4, 2.2, 1.3, () => fumaca(T.ponto(para, R + .1), [1, .45, .1, .95], 16, .9, 1.2, .14));
      mostrar(de, para, null, "✈ bombardeio");
    });
    return bombaAntes(de, para);
  };
  const nukeAntes = lancarNuclear;
  lancarNuclear = (de, para) => {
    if (E && de && para && apocalipse() && E.nucleares[E.dono[de]] >= 1 && E.dono[de] !== E.dono[para]) tela2(de, () => {
      viagem(de, para, M.caca, [.12, .12, .12, 1], .45, 3, 2.2, () => cogumelo(para));
      mostrar(de, para, null, "☢ ataque nuclear");
    });
    return nukeAntes(de, para);
  };

  /* ---------- a cada quadro ---------- */
  let espera = 0;
  T.aoQuadro((dt, cam) => {
    if (!E) return;
    tempo += dt;
    if ((espera -= dt) <= 0) { espera = .3; conferir(); }
    if (sumir > 0 && (sumir -= dt) <= 0) placar.hidden = true;
    const olho = cam?.olho;
    for (const t in MAPA) {
      const l = lugares[t], c = T.ponto(t, 1);
      // o outro lado do planeta não é desenhado
      l.g.visivel = !olho || (c[0] * olho[0] + c[1] * olho[1] + c[2] * olho[2]) / Math.hypot(...olho) > .15;
      if (!l.g.visivel) continue;
      l.moscas.forEach((m, k) => {
        const g = tempo * .9 + l.fase + k * Math.PI * 2 / l.moscas.length;
        assentar(m, local(t, Math.cos(g) * .3, Math.sin(g) * .24, .13 + Math.sin(g * 3) * .03), g);
        bater(m, k);
      });
      if (l.jato) { const g = -tempo * 1.7 + l.fase; assentar(l.jato, local(t, Math.cos(g) * .42, Math.sin(g) * .42, .42), g + Math.PI); }
      if (l.radio) {
        const q = .5 + .5 * Math.sin(tempo * 4);
        l.radio.aro.esc(.34 + q * .2); l.radio.aro.cor[3] = .95 - q * .5;
        l.radio.disco.esc(.7 + q * .15, .7 + q * .15, .12); l.radio.disco.cor[3] = .2 + q * .18;
      }
      l.gas?.filhos.forEach((b, k) => {
        const g = tempo * .5 + k * 1.05;
        b.pos(...local(t, Math.cos(g) * .28, Math.sin(g * 1.4) * .24, .16 + .06 * Math.sin(g * 2))).esc(.34 + .08 * Math.sin(g * 3));
      });
    }
    // a lista é trocada antes: ações criadas durante a volta caem na lista nova
    const atuais = acoes; acoes = [];
    const vivas = atuais.filter(f => f(dt));
    acoes.push(...vivas);
  });
  window.Guerra3D = { cogumelo, saltar, enxame, contar: () => ({ soltos: soltos.filhos.length, acoes: acoes.length }) };
}, { once: true });
