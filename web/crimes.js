/* Crimes de guerra: a parte brutal da guerra, com o preço que ela cobra. Tudo ficção e regra do jogo
   (o cérebro não "escolhe" cometer crime: quem manda é o governo de cada enxame, ou você).
   Todo crime deixa marca: o povo se revolta, as próprias tropas desanimam e o Tribunal das Moscas cobra. */
(() => {
  const CRIMES = {
    saque:     { icone: "🔥", nome: "saque da cidade", peso: 1 },
    cerco:     { icone: "🥀", nome: "cerco de fome", peso: 2 },
    colmeias:  { icone: "🏚", nome: "bombardeio das colmeias civis", peso: 3 },
    execucao:  { icone: "⛓", nome: "execução de prisioneiras", peso: 3 },
    forcado:   { icone: "⚒", nome: "trabalho forçado", peso: 2 },
    massacre:  { icone: "⚰", nome: "massacre na cidade conquistada", peso: 5 },
    gas:       { icone: "☣", nome: "ataque com gás", peso: 4 },
    atomica:   { icone: "☢", nome: "ataque nuclear", peso: 8 },
  };
  /* chance de crime em cada ocasião, pelo tipo de governo */
  const CHANCE = { moderado: .03, duro: .25, extremo: .65 };
  const CONDUTA = { leis: 0, saquear: .5, semlimites: 1 };
  const TRIBUNAL = 5;   // turnos entre uma sessão e outra
  const PENA = 8;       // peso de crimes que leva um enxame a julgamento

  const livro = () => E.crimes || (E.crimes = { conta: [{}, {}, {}, {}], peso: [0, 0, 0, 0], autos: [], tribunal: 1 });
  const ligado = () => $("crimesLigado").checked;
  const chance = (j, k) => {
    if (gente(j)) {
      const v = j === 0 ? $("conduta").value : E.condutaDe?.[j] || "saquear";
      return (k === "massacre" || k === "execucao") && v !== "semlimites" ? 0 : CONDUTA[v];
    }
    const tipo = E.arsenal?.gov?.[j]?.tipo || "moderado";
    return j === 3 ? CHANCE.duro / 2 : CHANCE[tipo] * (k === "massacre" ? .5 : 1);
  };

  function anotar(j, k, onde) {
    const l = livro(), c = CRIMES[k];
    l.conta[j][k] = (l.conta[j][k] || 0) + 1;
    l.peso[j] += c.peso;
    const texto = `${c.icone} ${JOG[j].nome}: ${c.nome} em ${MAPA[onde].nome} (turno ${E.turno}).`;
    l.autos.unshift(texto); l.autos.length = Math.min(l.autos.length, 30);
    registrar(texto);
    proprias(j).forEach(t => mudarHumor(t, -.01 * c.peso));   // as próprias tropas sentem vergonha e medo
    if (c.peso >= 3) { Epico.verso(texto, "luto"); Cena.aviso(onde, `${c.icone} ${c.nome.toUpperCase()}`, "#ff5a3c"); }
  }
  const tenta = (j, k) => ligado() && Math.random() < chance(j, k);
  const matar = (t, fracao) => { const n = Math.min(E.moscas[t] - 1, Math.ceil(E.moscas[t] * fracao)); if (n > 0) E.moscas[t] -= n; return Math.max(0, n); };

  const lutarAntes = lutar;
  lutar = async (de, para) => {
    const vale = de && para && E.moscas[de] >= 2 && E.dono[de] !== E.dono[para];
    if (!vale) return lutarAntes(de, para);
    const j = E.dono[de], vitima = E.dono[para], minha = partida;
    // antes do ataque: castigar quem está do outro lado
    if (tenta(j, "colmeias") && Math.random() < .35) {
      const n = matar(para, .2); mudarHumor(para, -.2); E.oper[para] = 0;
      anotar(j, "colmeias", para);
      if (n) registrar(`${n} moscas morrem sob os escombros de ${MAPA[para].nome}; as operárias param.`);
    } else if (tenta(j, "cerco") && Math.random() < .3 && E.acucar[vitima] > 0) {
      E.acucar[vitima] = Math.max(0, E.acucar[vitima] - 5); mudarHumor(para, -.15);
      anotar(j, "cerco", para);
    }
    const antes = E.moscas[para], r = await lutarAntes(de, para);
    if (minha !== partida) return r;
    const caiu = E.dono[para] !== vitima;
    if (caiu) {
      if (tenta(j, "massacre")) { matar(para, .5); E.humor[para] = .02; anotar(j, "massacre", para); }
      else if (tenta(j, "saque")) { E.acucar[j] += 4; mudarHumor(para, -.25); anotar(j, "saque", para); }
      if (E.vassalo[para] && tenta(j, "forcado")) { E.oper[para] += 2; mudarHumor(para, -.2); anotar(j, "forcado", para); }
    } else if (E.moscas[para] < antes && tenta(j, "execucao")) {
      if (matar(para, .15)) { mudarHumor(para, -.1); anotar(j, "execucao", para); }
    }
    desenhar();
    return r;
  };

  const gasAntes = lancarGas;
  lancarGas = async (de, para) => {
    const j = E.dono[de], ok = await gasAntes(de, para);
    if (ok && ligado()) anotar(j, "gas", para);
    return ok;
  };
  const atomicaAntes = lancarNuclear;
  lancarNuclear = async (de, para) => {
    const j = E.dono[de], ok = await atomicaAntes(de, para);
    if (ok && ligado()) anotar(j, "atomica", para);
    return ok;
  };

  /* ---------- o Tribunal das Moscas ---------- */
  function julgar() {
    const l = livro();
    if (E.fim !== null || E.turno - l.tribunal < TRIBUNAL) return;
    l.tribunal = E.turno;
    const reu = [0, 1, 2].filter(j => terr(j).length).sort((a, b) => l.peso[b] - l.peso[a])[0];
    if (reu === undefined || l.peso[reu] < PENA) return;
    const multa = Math.min(E.acucar[reu], l.peso[reu]);
    E.acucar[reu] -= multa;
    if (E.arsenal?.verba) E.arsenal.verba[reu] = 0;  // embargo: não entra arma
    terr(reu).forEach(t => mudarHumor(t, -.05));
    let sentenca = `multa de ${multa} de açúcar e embargo de armas`;
    if (l.peso[reu] >= 2 * PENA && E.arsenal?.gov?.[reu]?.tipo !== "moderado" && (reu !== 0 || E.auto)) {
      window.Arsenal?.trocar(reu, "moderado", "o Tribunal das Moscas prende os líderes");
      sentenca += " e prisão dos líderes";
    }
    // o resto do mundo passa a ajudar quem resiste
    const oprimidos = terr(reu).filter(t => E.humor[t] < .25).sort((a, b) => E.humor[a] - E.humor[b]).slice(0, 2);
    for (const t of oprimidos) {
      E.dono[t] = 3; E.vassalo[t] = false; E.humor[t] = .7; E.rebeldes = true;
      sentenca += `; ${MAPA[t].nome} se levanta e se declara livre`;
    }
    const texto = `⚖ Tribunal das Moscas condena ${JOG[reu].nome}: ${sentenca}.`;
    l.autos.unshift(texto); registrar(texto); Epico.cartao("Tribunal das Moscas", texto, "#e7d27a", true);
    l.peso[reu] = Math.floor(l.peso[reu] / 2);
  }
  const turnoAntes = inicioDeTurno;
  inicioDeTurno = j => { turnoAntes(j); if (j === 0 && ligado()) julgar(); };

  /* ---------- tela ---------- */
  const estilo = document.createElement("style");
  estilo.textContent = `#placarCrimes{font-size:12px;max-height:150px;overflow:auto}#placarCrimes .total{font-weight:700}#placarCrimes div{padding:1px 0;border-bottom:1px solid #ffffff10}`;
  document.head.append(estilo);
  const secao = document.createElement("section");
  secao.innerHTML = `<h2>⚖ Crimes de guerra</h2>
    <label><input type="checkbox" id="crimesLigado" checked> Guerra brutal: crimes de guerra acontecem</label>
    <label>Suas tropas: <select id="conduta"><option value="leis">respeitam as leis da guerra</option><option value="saquear" selected>saqueiam quando dá</option><option value="semlimites">sem limites</option></select></label>
    <div id="placarCrimes"></div>`;
  const dir = document.querySelector(".dir");
  dir.insertBefore(secao, dir.children[2]);

  const desenharAntes = desenhar;
  desenhar = () => {
    desenharAntes();
    const l = livro(), caixa = $("placarCrimes");
    caixa.textContent = "";
    const linha = (texto, cor, classe) => { const d = document.createElement("div"); d.textContent = texto; if (cor) d.style.color = cor; if (classe) d.className = classe; caixa.append(d); };
    for (let j = 0; j < 4; j++) {
      const feitos = Object.entries(l.conta[j]);
      if (feitos.length) linha(`${JOG[j].nome}: ${feitos.map(([k, n]) => `${CRIMES[k].icone}${n}`).join(" ")}`, JOG[j].cor, "total");
    }
    if (!l.autos.length) linha("Ainda nenhum crime registrado.");
    l.autos.slice(0, 8).forEach(t => linha(t));
  };

  window.Crimes = { anotar, julgar, livro, CRIMES };
  if (E) desenhar();
})();
