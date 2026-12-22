/* Arsenal: os enxames do computador (e o seu, no modo sozinho) usam as armas convencionais sempre.
   Gás só com governo linha-dura; bomba nuclear só com governo extremista, que só sobe em crise grave.
   Regra do jogo, não do cérebro: ele continua decidindo só quantas vezes a tromba estica. */
(() => {
  const ORDEM = ["tanque", "caca", "salto", "artilha", "gas", "forte", "medica"];
  const ICONE = { tanque: "🪲", caca: "✈️", salto: "🪂", artilha: "🎯", gas: "☣", forte: "🏰", medica: "⚕" };
  const NOME = { tanque: "besouro blindado", caca: "caça com bomba", salto: "paraquedistas", artilha: "artilharia", gas: "gás", forte: "trincheira", medica: "médica" };
  const VERBA = 9;            // açúcar por turno que só compra arma
  const MONTAGEM = 3;         // turnos de um governo extremista para montar uma bomba nuclear
  const GOVERNOS = {
    moderado: { icone: "🕊", nome: "moderado", lideres: ["Conselheira Orvalho", "Primeira-ministra Açucena", "Presidenta Brisa"] },
    duro:     { icone: "🪖", nome: "linha-dura", lideres: ["General Ferrão", "Marechala Ventania", "Chanceler Brasa"] },
    extremo:  { icone: "💀", nome: "extremista", lideres: ["Suprema Mandíbula", "a Zumbidora Eterna", "Comandante Cinza"] },
  };
  const INTERVALO = 4;        // no mínimo 4 turnos entre uma bomba nuclear e outra, no mundo todo
  const total = () => $("guerraTotal").checked;
  const mandado = j => !gente(j);  // o seu enxame só é equipado sozinho no modo automático

  function estado() {
    if (!E.arsenal) E.arsenal = { verba: [0, 0, 0, 0], passo: [0, 1, 2, 3], montando: [0, 0, 0, 0], ultima: -9, usos: [{}, {}, {}, {}] };
    if (!E.arsenal.gov) Object.assign(E.arsenal, {
      gov: [0, 1, 2, 3].map(j => ({ tipo: "moderado", lider: GOVERNOS.moderado.lideres[j % 3], desde: 1, lancou: 0 })),
      pico: [0, 0, 0, 0], atingido: [0, 0, 0, 0] });
    return E.arsenal;
  }
  const contar = (j, k) => { const u = estado().usos[j]; u[k] = (u[k] || 0) + 1; };

  /* ---------- quem governa ---------- */
  function trocar(j, tipo, motivo) {
    const g = estado().gov[j], x = GOVERNOS[tipo];
    Object.assign(g, { tipo, lider: sorteio(x.lideres), desde: E.turno, lancou: 0 });
    const texto = `${x.icone} ${JOG[j].nome}: ${g.lider} assume um governo ${x.nome} (${motivo}).`;
    registrar(texto);
    Epico.verso(texto, tipo === "extremo" ? "luto" : "gloria");
    if (tipo === "extremo") Epico.cartao("Extremistas no poder", texto, "#ff5a3c", true);
  }
  const crise = j => {
    const a = estado(), meus = terr(j), motivos = [];
    if (meus.length <= a.pico[j] * .6) motivos.push("perdeu boa parte do país");
    if (meus.length && meus.reduce((s, t) => s + E.humor[t], 0) / meus.length < .4) motivos.push("o povo está desesperado");
    if (a.atingido[j] && E.turno - a.atingido[j] <= 6) motivos.push("sofreu um ataque nuclear");
    return motivos;
  };
  function governar(j) {
    const a = estado(), g = a.gov[j];
    a.pico[j] = Math.max(a.pico[j], terr(j).length);
    const m = crise(j);
    if (g.tipo === "extremo" && g.lancou && E.turno - g.lancou >= 4) trocar(j, "moderado", "o povo derruba quem usou a bomba");
    else if (E.turno - g.desde < 3) return;
    else if (g.tipo === "moderado" && m.length && Math.random() < .25) trocar(j, "duro", m.join(" e "));
    else if (g.tipo === "duro" && m.length >= 2 && E.turno >= 6 && Math.random() < .3) trocar(j, "extremo", m.join(" e "));
    else if (g.tipo !== "moderado" && !m.length && Math.random() < .3) trocar(j, g.tipo === "extremo" ? "duro" : "moderado", "a crise passou");
  }

  /* ---------- compras ---------- */
  function armar(j) {
    const a = estado();
    const frente = proprias(j).filter(t => inimigos(t).length).sort((x, y) => E.moscas[y] - E.moscas[x]);
    if (!frente.length) return;
    a.verba[j] = Math.min(30, a.verba[j] + VERBA);
    const feitas = [];
    for (let tentativa = 0; tentativa < ORDEM.length && feitas.length < 3; tentativa++) {
      const k = ORDEM[a.passo[j] % ORDEM.length];
      const poupado = E.acucar[j];
      E.acucar[j] = a.verba[j];  // as compras saem da verba de armas, não do açúcar de moscas
      let onde = null;
      if (k === "gas" && a.gov[j].tipo === "moderado") { E.acucar[j] = poupado; a.passo[j]++; continue; }  // moderados não usam veneno
      if (k === "gas") onde = E.gases[j] < 1 && comprar(j, "gas", frente[0]) ? frente[0] : null;
      else if (k === "caca") {
        onde = cacas(j) < 2 && E.acucar[j] >= CUSTO.caca + CUSTO.bomba && comprar(j, "caca", frente[0]) ? frente[0] : null;
        if (cacas(j) > E.bombas[j] && comprar(j, "bomba", frente[0])) onde = onde || frente[0];
      } else onde = frente.find(t => Guerra.nivel(t, k) < Guerra.UN[k].max && Guerra.comprarUn(j, k, t)) || null;
      const faltou = !onde && E.acucar[j] < (k === "caca" ? 10 : k === "gas" ? CUSTO.gas : Guerra.UN[k].custo);
      a.verba[j] = E.acucar[j];
      E.acucar[j] = poupado;
      if (faltou) break;  // junta para o próximo turno
      a.passo[j]++;
      if (onde) feitas.push(`${ICONE[k]} ${NOME[k]} em ${MAPA[onde].nome}`);
    }
    if (feitas.length) registrar(`⚙ ${JOG[j].nome} arma a fronteira: ${feitas.join(", ")}.`);
    if (apocalipse() && a.gov[j].tipo === "extremo" && E.nucleares[j] < 1 && ++a.montando[j] >= MONTAGEM) {
      a.montando[j] = 0; E.nucleares[j]++;
      const texto = `☢ ${JOG[j].nome} terminou de montar uma bomba nuclear.`;
      registrar(texto); Epico.verso(texto, "luto");
    }
  }
  const turnoAntes = inicioDeTurno;
  inicioDeTurno = j => {
    // tempo de guerra: o povo se acostuma e o humor se recompõe um pouco, senão as bombas entregam tudo aos rebeldes
    if (total()) for (const t of terr(j)) if (!E.radio[t] && E.humor[t] < .5) mudarHumor(t, .07);
    turnoAntes(j);
    if (E.fim === null && mandado(j) && terr(j).length) { governar(j); if (total()) armar(j); }
  };

  /* ---------- a bomba nuclear ---------- */
  async function detonar(j) {
    const a = estado(), g = a.gov[j];
    // caso extremo: governo extremista E (quase derrotado, ou respondendo a um ataque nuclear)
    const acuado = terr(j).length <= Math.max(5, a.pico[j] * .5), revide = a.atingido[j] && E.turno - a.atingido[j] <= 6;
    if (!apocalipse() || E.fim !== null || !mandado(j) || E.nucleares[j] < 1 || g.tipo !== "extremo" || g.lancou || !(acuado || revide) || E.turno - a.ultima < INTERVALO) return;
    const de = proprias(j)[0];
    const para = Object.keys(MAPA).filter(t => E.dono[t] !== j && !E.radio[t] && E.moscas[t] >= 3 && !window.aliados?.(j, E.dono[t]))
      .sort((x, y) => E.moscas[y] - E.moscas[x])[0];
    if (!de || !para) return;
    a.ultima = g.lancou = E.turno;
    pensar(j, `${g.lider}, governo extremista, ${revide ? "quer revide" : "está acuada"}. REGRA: lançar no território inimigo mais cheio (${MAPA[para].nome}, ${E.moscas[para]} moscas).`);
    sel = de; alvo = para; desenhar();
    await lancarNuclear(de, para);
    sel = alvo = null;
  }
  const computadorAntes = computador;
  computador = async j => {
    estado();
    const minha = partida, r = await computadorAntes(j);
    if (minha === partida) await detonar(j);
    if (minha === partida) desenhar();
    return r;
  };

  /* só o seu clique ou um governo extremista chegam à bomba; a antiga regra de "desespero" fica desligada */
  nuclearDoComputador = () => null;
  const comprarAntes = comprar;
  comprar = (j, tipo, t) => {
    if (mandado(j) && ((tipo === "gas" && estado().gov[j].tipo === "moderado") || (tipo === "nuclear" && estado().gov[j].tipo !== "extremo"))) return false;
    return comprarAntes(j, tipo, t);
  };
  const atomica = lancarNuclear;
  lancarNuclear = async (de, para) => {
    const vitima = E.dono[para], ok = await atomica(de, para);
    if (ok) estado().atingido[vitima] = E.turno;
    return ok;
  };

  /* ---------- mostrar no mapa e contar ---------- */
  const lutarAntes = lutar;
  lutar = async (de, para) => {
    if (de && para && E.moscas[de] >= 2 && E.dono[de] !== E.dono[para]) {
      const u = Guerra.unidades(de), v = Guerra.unidades(para);
      const ataque = ["tanque", "artilha"].filter(k => u[k]), defesa = ["tanque", "forte", "medica"].filter(k => v[k]);
      ataque.forEach(k => contar(E.dono[de], k));
      defesa.forEach(k => contar(E.dono[para], k));
      if (ataque.length) Cena.aviso(de, ataque.map(k => ICONE[k]).join("") + " AVANÇAR", JOG[E.dono[de]].cor);
      if (defesa.length) Cena.aviso(para, defesa.map(k => ICONE[k]).join("") + " DEFESA", JOG[E.dono[para]].cor);
    }
    return lutarAntes(de, para);
  };
  for (const [chave, ler, gravar] of [["nuclear", () => lancarNuclear, f => lancarNuclear = f], ["caca", () => bombardear, f => bombardear = f], ["gas", () => lancarGas, f => lancarGas = f]]) {
    const antes = ler();
    gravar(async (de, para) => {
      const j = E.dono[de], ok = await antes(de, para);
      if (ok) { contar(j, chave); desenhar(); }
      return ok;
    });
  }
  const registrarAntes = registrar;
  registrar = texto => {
    registrarAntes(texto);
    if (E && texto.startsWith("🪂")) { const t = Object.keys(MAPA).find(t => texto.includes(`de ${MAPA[t].nome} sobre`)); if (t) contar(E.dono[t], "salto"); }
  };

  /* ---------- tela ---------- */
  const estilo = document.createElement("style");
  estilo.textContent = `#placarArmas{width:100%;font-size:12px;border-collapse:collapse;text-align:center}#placarArmas td{padding:2px;border-bottom:1px solid #ffffff14}
    #placarArmas td:first-child{text-align:left;font-weight:700}`;
  document.head.append(estilo);
  const secao = document.createElement("section");
  secao.innerHTML = `<h2>☢ Arsenal e governos</h2>
    <label><input type="checkbox" id="guerraTotal" checked> Arsenal completo: os enxames compram e usam armas (a nuclear, só em caso extremo)</label>
    <table id="placarArmas" aria-label="armas usadas por cada enxame"></table>`;
  const dir = document.querySelector(".dir");
  dir.insertBefore(secao, dir.children[1]);
  const guardada = (() => { try { return localStorage.getItem("enxameGuerraTotal"); } catch (e) { return null; } })();
  $("guerraTotal").checked = guardada !== "nao";
  function ligarApocalipse() {
    if (total()) { $("apocalipse").checked = true; $("apocalipse").dispatchEvent(new Event("change")); }
  }
  $("guerraTotal").addEventListener("change", () => {
    try { localStorage.setItem("enxameGuerraTotal", total() ? "sim" : "nao"); } catch (e) { /* sem espaço */ }
    if (total()) ligarApocalipse(); else { $("apocalipse").checked = false; $("apocalipse").dispatchEvent(new Event("change")); }
    desenhar();
  });

  const desenharAntes = desenhar;
  desenhar = () => {
    const a = estado();
    desenharAntes();
    const t = $("placarArmas");
    t.textContent = "";
    const colunas = ["nuclear", "caca", "gas", "salto", "tanque", "artilha"];
    const linha = celulas => { const r = t.insertRow(); celulas.forEach(c => { r.insertCell().textContent = c; }); return r; };
    linha(["usou", "☢", "✈️", "☣", "🪂", "🪲", "🎯"]);
    for (let j = 0; j < 4; j++) {
      if (!terr(j).length && !Object.keys(a.usos[j]).length) continue;
      linha([`${GOVERNOS[a.gov[j].tipo].icone} ${JOG[j].nome}`, ...colunas.map(k => a.usos[j][k] || 0)]).cells[0].style.color = JOG[j].cor;
    }
  };

  window.Arsenal = { armar, detonar, governar, trocar, usos: () => estado().usos };
  ligarApocalipse();
  if (E) desenhar();
})();
