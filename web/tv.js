/* A cara nova: o 3D na tela inteira (planeta ou cidade), no estilo de telejornal. O jogo é o mesmo de sempre por baixo:
   clicar num território aqui chama o mesmo clicar() do mapa, e o mapa plano continua na gaveta "Mapa e batalhas". */
(async () => {
  // a moldura entra na hora (síncrona), para sala.js já encontrar o #tvExtra
  const moldura = document.createElement("script");
  moldura.src = "palco-ui.js"; document.body.append(moldura);
  const prontaUI = new Promise(r => moldura.onload = r);
  const textos = await Promise.all(["tresd/motor3d.js", "tresd/planeta.js", "tresd/cidade.js", "palco-cidade.js"].map(u => fetch(u).then(r => r.text())));
  await prontaUI;
  // escopo próprio: o motor 3D tem nomes curtos (No, hex, M4) que não podem colidir com os do jogo
  const { Motor, No, M4, Formas, hex, Planeta } = new Function("MAPA", textos.slice(0, 2).join("\n;\n") + "\nreturn { Motor, No, M4, Formas, hex, Planeta };")(MAPA);
  const tela = $("tvCena");
  $("tvBaixo").append($("jornalTira"), $("narra"));
  let motor;
  try { motor = new Motor(tela); } catch (e) { document.body.classList.add("sem3d"); TVUI.gaveta("estudio"); return; }  // sem WebGL2 fica o mapa plano
  const globo = Planeta.iniciar(motor, () => {});
  // contrato para os outros módulos 3D (guerra3d.js): não remover nem renomear
  const efeitos = globo.add(new No()), ouvintes = [];

  let lon = 0, lat = .35, rumo = [0, .35], longe = 13, atual = 14, parado = 0, arrasto = null, moveu = 0, cam;
  const irPara = t => { const [x, y] = Planeta.POS[t]; rumo = [x * Math.PI / 180, Math.max(-1, Math.min(1, y * Math.PI / 180))]; parado = 6; };
  $("tvMais").onclick = () => { longe = Math.max(8, longe - 1.6); palco.zoom(-1.6); };
  $("tvMenos").onclick = () => { longe = Math.min(24, longe + 1.6); palco.zoom(1.6); };
  $("tvAtacar").onclick = () => botaoAtacar.dispatchEvent(new MouseEvent("click"));

  tela.addEventListener("pointerdown", e => { arrasto = [e.clientX, e.clientY]; moveu = 0; tela.setPointerCapture(e.pointerId); });
  tela.addEventListener("pointermove", e => {
    if (!arrasto) return;
    if (palco.cidade) { palco.girar(e.clientX - arrasto[0], e.clientY - arrasto[1]); arrasto = [e.clientX, e.clientY]; return; }
    moveu += Math.abs(e.clientX - arrasto[0]) + Math.abs(e.clientY - arrasto[1]);
    rumo = [rumo[0] - (e.clientX - arrasto[0]) * .007, Math.max(-1.3, Math.min(1.3, rumo[1] + (e.clientY - arrasto[1]) * .006))];
    [lon, lat] = rumo; arrasto = [e.clientX, e.clientY]; parado = 8;
  });
  tela.addEventListener("pointerup", e => {
    arrasto = null;
    if (moveu > 6 || palco.cidade) return;
    const r = tela.getBoundingClientRect(), t = Planeta.tocado(e.clientX - r.left, e.clientY - r.top, tela.clientWidth, tela.clientHeight, cam);
    if (t) { clicar(t); oferecer(t, e.clientX, e.clientY); }
  });
  tela.addEventListener("wheel", e => { e.preventDefault(); if (palco.cidade) return palco.zoom(Math.sign(e.deltaY)); longe = Math.max(8, Math.min(24, longe + Math.sign(e.deltaY))); }, { passive: false });

  // letreiros: um por território (moscas) e um por enxame (nome)
  const fichas = {};
  for (const t in MAPA) {
    const b = fichas[t] = document.createElement("button");
    b.onclick = e => { clicar(t); oferecer(t, e.clientX, e.clientY); }; b.onmouseenter = () => b.dataset.sobre = "1"; b.onmouseleave = () => b.dataset.sobre = ""; $("tvFichas").append(b);
  }
  const nomes = JOG.map(() => $("tvPaises").appendChild(document.createElement("span")));

  // a guerra aparecendo: voos e clarões nos mesmos momentos em que o jogo ataca
  const cor = t => hex(JOG[E.dono[t]].cor);
  // clicar num território continua sendo o comando do jogo; este botão, ao lado do clique, abre a cidade dele
  const verCidade = document.createElement("button");
  verCidade.id = "tvVerDaqui"; verCidade.hidden = true;
  verCidade.style.cssText = "position:fixed;z-index:30;transform:translate(-50%,0);padding:7px 12px;border:0;border-radius:4px;background:#1f1d1a;color:#fff;font:600 13px 'Segoe UI',system-ui;box-shadow:0 4px 16px #0009;cursor:pointer;white-space:nowrap";
  document.body.append(verCidade);
  let someEm = 0;
  function oferecer(t, x, y) {
    if (palco.cidade) return;
    clearTimeout(someEm);
    verCidade.textContent = `\u{1F3D9} Ver a cidade de ${MAPA[t].nome}`;
    verCidade.hidden = false;
    const m = verCidade.offsetWidth / 2 + 6;
    verCidade.style.left = Math.max(m, Math.min(innerWidth - m, x)) + "px";
    verCidade.style.top = Math.min(innerHeight - 80, y + 18) + "px";
    verCidade.onclick = () => {
      palco.ver(true, t);
      verCidade.hidden = true;
    };
    someEm = setTimeout(() => { if (!palco.cidade) verCidade.hidden = true; }, 8000);
  }
  const voo = (de, para, tipo) => { if (!E || !de || !para) return; irPara(para); Planeta.voar(de, para, cor(de), tipo); };
  const lutarAntes = lutar; lutar = (de, para) => { voo(de, para, "ataque"); return lutarAntes(de, para); };
  const nukeAntes = lancarNuclear; lancarNuclear = (de, para) => { voo(de, para, "bomba"); return nukeAntes(de, para); };
  const bombaAntes = bombardear; bombardear = (de, para) => { voo(de, para, "bombardeio"); return bombaAntes(de, para); };
  const gasAntes = lancarGas; lancarGas = (de, para) => { voo(de, para, "gas"); return gasAntes(de, para); };

  // durante a batalha o jogo antigo pulava para a aba do cérebro; agora só vai quando você pede
  let pedido = false;
  $("abaArena").addEventListener("click", () => pedido = true, true);
  const abaAntes = aba;
  aba = q => { if (q === "arena" && !pedido) return; pedido = false; abaAntes(q); };

  window.TV3D = { motor, No, M4, Formas, hex, R: Planeta.R, globo, efeitos, tela,
    ponto: (t, r = Planeta.R) => { const [x, y] = Planeta.POS[t], a = x * Math.PI / 180, b = y * Math.PI / 180; return [r * Math.cos(b) * Math.sin(a), r * Math.sin(b), r * Math.cos(b) * Math.cos(a)]; },
    irPara, aoQuadro: f => ouvintes.push(f), get camera() { return cam; }, get plano() { return palco.cidade; } };
  dispatchEvent(new Event("tv3d"));
  const palco = new Function(textos[0] + "\n;\n" + textos[2].replaceAll('"ph/', '"tresd/ph/').replaceAll('"modelos/', '"tresd/modelos/') + "\n;\n" + textos[3] + "\nreturn palcoCidade;")()(motor);
  window.TVPalco = palco;
  let antes = performance.now();
  function quadro(agora) {
    requestAnimationFrame(quadro);
    const dt = Math.min(.1, (agora - antes) / 1000); antes = agora;
    if (!E || !tela.clientWidth || document.hidden) return;
    const marcas = {}, radio = {};
    for (const t in MAPA) {
      const c = document.getElementById(t)?.getAttribute("class") || "";
      const m = / sel/.test(c) ? "sel" : / alvo/.test(c) ? "alvo" : / pode/.test(c) ? "pode" : "";
      if (m) marcas[t] = m;
      if (E.radio[t]) radio[t] = 1;
    }
    const mundo = { donos: E.dono, radio, marcas, paises: JOG.map(j => ({ cor: j.cor, vivo: true })) };
    Planeta.atualizar(mundo);
    Planeta.passo(dt);
    for (const f of ouvintes) try { f(dt, cam); } catch (e) { console.warn(e); }

    const razao = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(tela.clientWidth * razao), h = Math.round(tela.clientHeight * razao);
    if (tela.width !== w || tela.height !== h) { tela.width = w; tela.height = h; }
    const k = Math.min(1, dt * 2.5);
    atual += (longe * Math.max(1, .86 * h / w) - atual) * k;
    let volta = rumo[0] - lon; volta = Math.atan2(Math.sin(volta), Math.cos(volta));
    lon += volta * k; lat += (rumo[1] - lat) * k;
    parado = Math.max(0, parado - dt);
    if (!arrasto && !parado) rumo[0] += dt * .025;
    cam = { olho: [atual * Math.cos(lat) * Math.sin(lon), atual * Math.sin(lat), atual * Math.cos(lat) * Math.cos(lon)], alvo: [0, 0, 0], fov: .7 };
    motor.ceu = hex("#0e1424"); motor.dens = 0; motor.sol = cam.olho.map(v => v / atual); motor.amb = [.62, .66, .75]; motor.corSol = [.55, .52, .46];
    document.body.classList.toggle("vendo-cidade", palco.cidade);
    palco.quadro(dt, w, h);
    if (!palco.cidade) {
      motor.ceu = hex("#0e1424"); motor.dens = 0; motor.sol = cam.olho.map(v => v / atual); motor.amb = [.62, .66, .75]; motor.corSol = [.55, .52, .46];
      motor.desenhar(globo, cam, [0, 0, w, h], false, false);
    }
    $("tvAtacar").hidden = botaoAtacar.style.display === "none";
    if (palco.cidade) return;

    const W = tela.clientWidth, H = tela.clientHeight;
    const naTela = (p, limite) => {
      const r = Math.hypot(...p);
      return (p[0] * cam.olho[0] + p[1] * cam.olho[1] + p[2] * cam.olho[2]) / (r * atual) > limite ? motor.projetar(p, W, H) : null;
    };
    const ponto = (t, r) => { const [x, y] = Planeta.POS[t], a = x * Math.PI / 180, b = y * Math.PI / 180; return [r * Math.cos(b) * Math.sin(a), r * Math.sin(b), r * Math.cos(b) * Math.cos(a)]; };
    // primeiro todos os números ganham lugar; depois o nome entra onde couber sem cobrir ninguém
    const vistos = [];
    for (const t in MAPA) {
      const b = fichas[t], p3 = ponto(t, Planeta.R + .05), q = naTela(p3, .3);
      b.hidden = !q;
      if (q) vistos.push({ t, b, q, frente: p3[0] * cam.olho[0] + p3[1] * cam.olho[1] + p3[2] * cam.olho[2] });
    }
    vistos.sort((a, b) => b.frente - a.frente);
    const caixas = vistos.map(v => [v.q[0], v.q[1], 12 + 7 * String(E.moscas[v.t]).length]);
    const tudo = longe <= 10.5;
    vistos.forEach(({ t, b, q }, k) => {
      const extra = (E.radio[t] ? "☢" : "") + (E.gas[t] ? "☣" : "") + (E.vassalo[t] ? "⛓" : "") + (E.caca[t] ? "✈" : "");
      const inteiro = `${MAPA[t].nome} · ${E.moscas[t]}${extra}`, largura = inteiro.length * 5.9 + 12;
      const cabe = caixas.every((c, n) => n === k || Math.abs(c[0] - q[0]) * 2 >= c[2] + largura + 2 || Math.abs(c[1] - q[1]) >= 16);
      const comNome = tudo || cabe || b.dataset.sobre === "1";
      if (comNome) caixas[k][2] = largura;
      b.textContent = (window.Mesa?.marca(E.dono[t]) || "") + (comNome ? inteiro : E.moscas[t] + extra);
      b.style.transform = `translate(${q[0]}px,${q[1]}px) translate(-50%,-50%)`;
      b.style.background = JOG[E.dono[t]].cor;
      b.className = (marcas[t] || "") + " " + (window.Mesa?.destaque(t) || "");
      b.title = `${MAPA[t].nome} · ${JOG[E.dono[t]].nome} · ${E.moscas[t]} moscas · humor ${rosto(E.humor[t])}`;
      b.setAttribute("aria-label", b.title);
    });
    const postos = [];  // letreiros já colocados, para um não cair em cima do outro
    JOG.forEach((j, i) => {
      const meus = terr(i);
      let q = null;
      if (meus.length) {
        const soma = meus.map(t => ponto(t, 1)).reduce((s, v) => [s[0] + v[0], s[1] + v[1], s[2] + v[2]]);
        const perto = meus.reduce((a, t) => ponto(t, 1).reduce((s, v, n) => s + v * soma[n], 0) > ponto(a, 1).reduce((s, v, n) => s + v * soma[n], 0) ? t : a);
        q = naTela(ponto(perto, Planeta.R + .3), .55);
      }
      nomes[i].hidden = !q;
      if (!q) return;
      nomes[i].textContent = j.nome;
      nomes[i].style.borderColor = j.cor;
      let y = q[1] - 16;
      while (postos.some(p => Math.abs(p[0] - q[0]) < 92 && Math.abs(p[1] - y) < 25)) y -= 26;
      postos.push([q[0], y]);
      nomes[i].style.transform = `translate(${q[0]}px,${y}px) translate(-50%,-100%)`;
    });
  }
  requestAnimationFrame(quadro);
})();
