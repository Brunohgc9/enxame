/* O seu exército (nome, cor, brasão, doutrina), generais, missões e a janelinha para a guerra ficar de lado.
   Generais e doutrinas só mudam a força do açúcar ou a colheita; quantas vezes a tromba estica continua sendo do cérebro. */
(() => {
  const DOUTRINAS = {
    ofensiva: { nome: "Ofensiva", texto: "+4 Hz quando ataca" },
    muralha:  { nome: "Muralha", texto: "+4 Hz quando defende" },
    fartura:  { nome: "Fartura", texto: "+2 de açúcar por turno" },
    colmeia:  { nome: "Colmeia", texto: "+2 moscas de reforço" },
  };
  const BRASOES = ["🪰", "🦅", "🐉", "🌻", "⚡", "👑", "🔥", "🌙", "🍓", "🏴"];
  const NOMES = ["Zumbida", "Mel Ferrão", "Asa de Ferro", "Olho Rubi", "Doce Fúria", "Pata Ligeira", "Néctar Negro", "Antena Fina", "Trovoada", "Dona Larva", "Vespertina", "Açucena", "Ventania", "Brasa", "Orvalho", "Penélope"];
  const ler = (chave, padrao) => { try { return { ...padrao, ...JSON.parse(localStorage.getItem(chave)) }; } catch (e) { return { ...padrao }; } };
  const guardar = (chave, v) => { try { localStorage.setItem(chave, JSON.stringify(v)); } catch (e) { /* sem espaço */ } };
  const ex = ler("enxameExercito", { nome: "", lema: "", cor: "#d9534f", brasao: "🪰", doutrina: "ofensiva" });
  const carreira = ler("enxameCarreira", { feitas: {}, vitorias: 0, conquistas: 0 });

  const generais = () => E.gen || (E.gen = []);
  const generalEm = t => generais().find(g => g.t === t);
  const forca = g => 2 + g.nivel;  // Hz

  /* ---------- força e economia ---------- */
  let atacando = null;
  const bonusAntes = Epico.bonus;
  Epico.bonus = (t, j) => {
    let v = bonusAntes(t, j);
    const g = generalEm(t);
    if (g && g.j === j) v += forca(g);
    if (j === 0 && ex.doutrina === "ofensiva" && atacando === t) v += 4;
    if (j === 0 && ex.doutrina === "muralha" && atacando !== t) v += 4;
    return v;
  };
  const rendaAntes = window.extraRenda;
  window.extraRenda = j => (rendaAntes?.(j) || 0) + (j === 0 && ex.doutrina === "fartura" ? 2 : 0);
  const reforcoAntes = window.extraReforcoSoc;
  window.extraReforcoSoc = j => (reforcoAntes?.(j) || 0) + (j === 0 && ex.doutrina === "colmeia" ? 2 : 0);
  const lutarAntes = lutar;
  lutar = async (de, para) => {
    atacando = de;
    try { return await lutarAntes(de, para); } finally { atacando = null; }
  };

  /* ---------- generais ---------- */
  function contratar(j, t) {
    const meus = generais().filter(g => g.j === j);
    if (!t || E.dono[t] !== j || E.acucar[j] < 8 || meus.length >= 3 || generalEm(t)) return false;
    E.acucar[j] -= 8;
    const livres = NOMES.filter(n => !generais().some(g => g.nome === n));
    const g = { j, t, nome: "General " + sorteio(livres.length ? livres : NOMES), nivel: 0, vitorias: 0 };
    generais().push(g);
    registrar(`★ ${g.nome} assume o comando das ${JOG[j].nome} em ${MAPA[t].nome}.`);
    return true;
  }
  function arrumarGenerais() {
    E.gen = generais().filter(g => {
      if (g.indo && E.dono[g.indo] === g.j && !generais().some(o => o !== g && o.t === g.indo)) { g.t = g.indo; delete g.indo; }
      if (E.dono[g.t] === g.j) return true;
      const refugio = terr(g.j).find(t => !generalEm(t));
      if (refugio && Math.random() < .5) { g.t = refugio; delete g.indo; registrar(`★ ${g.nome} escapa para ${MAPA[refugio].nome}.`); return true; }
      registrar(`★ ${g.nome} cai em ${MAPA[g.t].nome}. O enxame chora.`);
      return false;
    });
  }
  const batalhaAntes = Epico.batalha;
  Epico.batalha = b => {
    batalhaAntes(b);
    const venceu = b.atacanteVence ? b.de : b.para, g = generalEm(venceu);
    if (g) {
      g.vitorias++;
      if (g.vitorias % 2 === 0 && g.nivel < 4) { g.nivel++; registrar(`★ ${g.nome} sobe para o nível ${g.nivel} (+${forca(g)} Hz).`); }
      if (b.conquista && b.atacanteVence) g.indo = b.para;
    }
    const meu = b.atacanteVence ? b.donoPara !== 0 && b.donoDe === 0 : b.donoPara === 0;
    if (meu) {
      carreira.vitorias++;
      if (b.conquista) carreira.conquistas++;
      if (b.atacanteVence && b.a < b.d) cumprir("davi");
      if (b.atacanteVence && E.manobra === "blitz") cumprir("raio");
      guardar("enxameCarreira", carreira);
    }
  };
  const turnoAntes = inicioDeTurno;
  inicioDeTurno = j => {
    turnoAntes(j);
    if (E.fim !== null || gente(j) || !terr(j).length) return;
    const fronteira = proprias(j).filter(t => inimigos(t).length && !generalEm(t)).sort((a, b) => ameaca(b) - ameaca(a))[0];
    if (fronteira && E.acucar[j] >= 11 && Math.random() < .5) contratar(j, fronteira);
  };

  /* ---------- missões ---------- */
  const MISSOES = {
    primeira:  { texto: "Vencer a primeira batalha", premio: 3, ok: () => carreira.vitorias >= 1 },
    dez:       { texto: "Vencer 10 batalhas", premio: 6, ok: () => carreira.vitorias >= 10 },
    cinco:     { texto: "Conquistar 5 territórios", premio: 6, ok: () => carreira.conquistas >= 5 },
    davi:      { texto: "Vencer atacando com menos moscas", premio: 8, ok: () => false },
    raio:      { texto: "Vencer um ataque em blitz", premio: 5, ok: () => false },
    comando:   { texto: "Ter 3 generais ao mesmo tempo", premio: 6, ok: () => generais().filter(g => g.j === 0).length >= 3 },
    estrela:   { texto: "Levar uma general ao nível 3", premio: 10, ok: () => generais().some(g => g.j === 0 && g.nivel >= 3) },
    continente:{ texto: "Dominar um continente inteiro", premio: 10, ok: () => Object.keys(CONT).some(c => dominaCont(0, c)) },
    sabia:     { texto: "Fazer 2 descobertas científicas", premio: 6, ok: () => Object.keys(E.tec?.[0] || {}).length >= 2 },
    veterana:  { texto: "Chegar ao turno 15", premio: 8, ok: () => E.turno >= 15 && terr(0).length > 0 },
    imperio:   { texto: "Vencer uma guerra", premio: 20, ok: () => E.fim === 0 },
  };
  const PATENTES = ["Larva", "Pupa", "Soldada", "Capitã", "Coronel", "Marechala"];
  const patente = () => PATENTES[Math.min(5, Math.floor(Object.keys(carreira.feitas).length / 2))];
  function cumprir(k) {
    if (carreira.feitas[k]) return;
    carreira.feitas[k] = true;
    E.acucar[0] += MISSOES[k].premio;
    guardar("enxameCarreira", carreira);
    registrar(`🏅 Missão cumprida: ${MISSOES[k].texto} (+${MISSOES[k].premio} 🍬).`);
    Epico.verso(`Missão cumprida: ${MISSOES[k].texto}.`, "gloria");
  }

  /* ---------- tela ---------- */
  const estilo = document.createElement("style");
  estilo.textContent = `#exercito input[type=text]{width:100%;box-sizing:border-box;margin:3px 0;padding:6px;border-radius:5px;border:1px solid #2c4a5e;background:#0b1a24;color:inherit}
    #exercito .linha{display:flex;gap:6px;align-items:center;margin:3px 0}#exercito select{flex:1;padding:4px}
    #gens button{margin:3px 0;font-size:12px;padding:5px 8px}#gens div,#missoes div{font-size:12px;margin:2px 0}#missoes .feita{opacity:.55;text-decoration:line-through}
    #flutua{position:fixed;right:10px;top:10px;z-index:40;width:300px;height:330px;background:#0d1f2c;border:1px solid #3d6b88;border-radius:10px;box-shadow:0 8px 30px #000a;overflow:auto}`;
  document.head.append(estilo);
  const secao = document.createElement("section");
  secao.id = "exercito";
  secao.innerHTML = `<h2>🏳 Meu exército <small id="patente"></small></h2>
    <input type="text" id="exNome" maxlength="24" placeholder="Nome do seu exército" aria-label="nome do exército">
    <input type="text" id="exLema" maxlength="60" placeholder="Grito de guerra" aria-label="grito de guerra">
    <div class="linha"><input type="color" id="exCor" aria-label="cor do exército"><select id="exBrasao" aria-label="brasão"></select><select id="exDoutrina" aria-label="doutrina"></select></div>
    <button id="janelinha">🪟 Deixar a guerra numa janelinha</button>
    <div class="rotuloGrupo">Generais (até 3, custam 8 🍬)</div><div id="gens"></div>
    <details><summary><b>Missões</b> <span id="quantas"></span></summary><div id="missoes"></div></details>`;
  const dir = document.querySelector(".dir");
  dir.insertBefore(secao, dir.children[1]);
  for (const b of BRASOES) $("exBrasao").add(new Option(b, b));
  for (const [k, d] of Object.entries(DOUTRINAS)) $("exDoutrina").add(new Option(`${d.nome} (${d.texto})`, k));
  const campos = { exNome: "nome", exLema: "lema", exCor: "cor", exBrasao: "brasao", exDoutrina: "doutrina" };
  function vestir() {
    JOG[0].cor = ex.cor;
    JOG[0].nome = ex.nome.trim() || (E?.auto ? "Drosófilas" : "Você");
  }
  for (const [id, chave] of Object.entries(campos)) {
    $(id).value = ex[chave];
    $(id).addEventListener("change", () => { ex[chave] = $(id).value; guardar("enxameExercito", ex); vestir(); desenhar(); });
  }
  const nomearAntes = nomear;
  nomear = () => { nomearAntes(); vestir(); if (E.auto) $("auto").textContent = "⏹ Parar (eu assumo o comando)"; };

  const desenharAntes = desenhar;
  desenhar = () => {
    vestir(); arrumarGenerais();
    for (const k in MISSOES) if (!carreira.feitas[k] && MISSOES[k].ok()) cumprir(k);
    desenharAntes();
    $("patente").textContent = `${ex.brasao} patente: ${patente()}`;
    $("gens").textContent = "";
    for (const g of generais().filter(g => g.j === 0)) {
      const d = document.createElement("div");
      d.textContent = `★ ${g.nome} em ${MAPA[g.t].nome}: nível ${g.nivel}, +${forca(g)} Hz, ${g.vitorias} vitórias`;
      $("gens").append(d);
    }
    const meu = sel && E.dono[sel] === 0 && !E.auto && !E.vez && E.fim === null && !ocupado;
    botao(meu ? `★ Nomear general em ${MAPA[sel].nome}` : "★ Escolha um território seu para nomear", () => { if (contratar(0, sel)) desenhar(); },
      !meu || E.acucar[0] < 8 || !!generalEm(sel) || generais().filter(g => g.j === 0).length >= 3, "gens");
    $("quantas").textContent = `${Object.keys(carreira.feitas).length}/${Object.keys(MISSOES).length}`;
    $("missoes").textContent = "";
    for (const [k, m] of Object.entries(MISSOES)) {
      const d = document.createElement("div");
      d.textContent = `${carreira.feitas[k] ? "✅" : "▫"} ${m.texto} (+${m.premio} 🍬)`;
      d.className = carreira.feitas[k] ? "feita" : "";
      $("missoes").append(d);
    }
    for (const g of generais()) fichas[g.t][3].textContent = "★" + fichas[g.t][3].textContent;
  };

  /* ---------- não travar com a aba escondida ---------- */
  // as animações só andam com a aba visível; escondida, a guerra segue sem esperar por elas
  const escondida = () => new Promise(ok => {
    if (document.hidden) return ok();
    const ver = () => { if (document.hidden) { document.removeEventListener("visibilitychange", ver); ok(); } };
    document.addEventListener("visibilitychange", ver);
  });
  const semTravar = p => Promise.race([p, escondida()]);
  const cenaAntes = Cena.lutar;
  Cena.lutar = (...a) => {
    const c = cenaAntes(...a);
    return { get chegou() { return semTravar(c.chegou); }, encerrar: (...x) => semTravar(c.encerrar(...x)), abortar: () => c.abortar() };
  };
  const dueloAntes = Duelo.mostrar;
  Duelo.mostrar = (...a) => semTravar(dueloAntes(...a));
  const arenaAntes = Arena.mostrar;
  Arena.mostrar = (...a) => semTravar(arenaAntes(...a));

  /* ---------- janelinha ---------- */
  let janela = null, relogio = 0;
  function montar(doc, raiz) {
    raiz.innerHTML = `<div style="font:13px system-ui;color:#e8eef5;padding:8px">
      <b class="t"></b><div class="l" style="opacity:.75;font-style:italic"></div>
      <canvas width="288" height="116" style="width:100%;background:#12365a;border-radius:6px;margin:6px 0"></canvas>
      <div class="n"></div><div class="d" style="font-size:11px;opacity:.8;margin:6px 0"></div>
      <button class="a" style="padding:6px 10px;border:0;border-radius:6px;background:#5fcf80;font-weight:700;cursor:pointer"></button>
      <button class="f" style="padding:6px 10px;border:0;border-radius:6px;cursor:pointer">fechar</button></div>`;
    const q = s => raiz.querySelector(s), g2 = q("canvas").getContext("2d");
    const caminhos = Object.keys(MAPA).map(t => [t, new Path2D(MAPA[t].d)]);
    q(".a").onclick = () => { alternarAuto(); atualizar(); };
    q(".f").onclick = fechar;
    function atualizar() {
      q(".t").textContent = `${ex.brasao} ${JOG[0].nome} · ${patente()} · turno ${E.turno}`;
      q(".l").textContent = ex.lema ? `“${ex.lema}”` : "";
      g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(0, 0, 288, 116); g2.setTransform(.2, 0, 0, .2, 0, 0);
      for (const [t, p] of caminhos) { g2.fillStyle = JOG[E.dono[t]].cor; g2.fill(p); }
      q(".n").textContent = `${terr(0).length} territórios · ${terr(0).reduce((s, t) => s + E.moscas[t], 0)} moscas · ${E.acucar[0]} 🍬 · ★ ${generais().filter(g => g.j === 0).length}` + (E.fim !== null ? " · guerra encerrada" : "");
      q(".d").textContent = "";
      for (const linha of [...$("diario").children].slice(0, 4)) { const d = doc.createElement("div"); d.textContent = linha.textContent.slice(0, 110); q(".d").append(d); }
      q(".a").textContent = E.auto ? "⏹ Parar" : "▶ Lutar sozinhas";
    }
    atualizar();
    return atualizar;
  }
  function fechar() {
    clearInterval(relogio);
    const j = janela; janela = null;
    if (j) j.close ? j.close() : j.remove();
  }
  $("janelinha").onclick = async () => {
    if (janela) return fechar();
    if (window.documentPictureInPicture) {  // janela que fica por cima das outras (Chrome e Edge)
      try {
        const w = await documentPictureInPicture.requestWindow({ width: 310, height: 340 });
        janela = w; w.document.body.style.cssText = "margin:0;background:#0d1f2c";
        const atualizar = montar(w.document, w.document.body);
        relogio = w.setInterval(atualizar, 1000);
        w.addEventListener("pagehide", () => { janela = null; });
        return;
      } catch (e) { /* o navegador recusou: fica dentro da página */ }
    }
    const div = document.createElement("div");
    div.id = "flutua"; document.body.append(div); janela = div;
    relogio = setInterval(montar(document, div), 1000);
    registrar("Este navegador não abre janela por cima dos outros programas; a janelinha ficou dentro da página.");
  };

  window.Carreira = { exercito: ex, carreira, contratar, generalEm, MISSOES, patente };
  if (E) desenhar();
})();
