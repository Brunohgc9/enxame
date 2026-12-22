/* O que veio do "mundo vivo" novo e o war ainda não tinha: chefes de governo que envelhecem e são
   substituídos, golpes, investimentos no país, comércio e embargo entre colônias e programa atômico em etapas.
   Só acrescenta. Quando uma colônia "decide", quem vota é o cérebro (window.Conselho); o resto é regra do jogo. */
(() => {
  const IDS = [0, 1, 2];
  const AREAS = {
    comida:     { icone: "🍌", nome: "Comida",     texto: "+1 de açúcar por turno a cada 2 níveis" },
    ciencia:    { icone: "🔬", nome: "Ciência",    texto: "+1 de ciência por turno a cada 2 níveis" },
    saude:      { icone: "🏥", nome: "Saúde",      texto: "8% de chance por nível de nascer 1 mosca extra por turno" },
    imprensa:   { icone: "📰", nome: "Imprensa",   texto: "o humor sobe um pouco e o golpe fica mais difícil" },
    defesa:     { icone: "🛡", nome: "Defesa",     texto: "+1 Hz por nível ao defender" },
    espionagem: { icone: "🕵", nome: "Espionagem", texto: "rouba ciência, sabota programas atômicos e barra espiãs" },
  };
  const MAXIMO = 5;
  const custo = nivel => 6 + 2 * nivel;
  const ETAPAS = [
    { nome: "Pesquisa do átomo", acucar: 4, ciencia: 6 },
    { nome: "Enriquecimento",    acucar: 8, ciencia: 0 },
    { nome: "Montagem da ogiva", acucar: 10, ciencia: 0 },
  ];
  const TURNOS_ETAPA = 2;
  const NOMES = ["Orvalho", "Ferrão", "Brisa", "Açucena", "Brasa", "Cinza", "Ventania", "Pitanga", "Jambo", "Cajá",
    "Sereno", "Umbu", "Faísca", "Tamarindo", "Aurora", "Caqui"];

  const novoNome = fora => sorteio(NOMES.filter(n => n !== fora));
  function estado() {
    if (!E.mundo2) E.mundo2 = {
      chefes: IDS.map(j => ({ nome: NOMES[(j * 5 + Math.floor(Math.random() * 5)) % NOMES.length], idade: 24 + Math.floor(Math.random() * 30), desde: 1 })),
      inv: IDS.map(() => Object.fromEntries(Object.keys(AREAS).map(a => [a, 0]))),
      laco: {},                                  // "a-b": {tipo: "comercio"} ou {tipo: "embargo", de: a}
      atomo: IDS.map(() => ({ etapa: 0, pronta: 0 })),
    };
    return E.mundo2;
  }
  const nivel = (j, a) => E.mundo2?.inv?.[j]?.[a] || 0;
  const chave = (a, b) => `${Math.min(a, b)}-${Math.max(a, b)}`;
  const vivo = j => terr(j).length > 0;
  const apoio = j => {
    const meus = terr(j), humor = meus.reduce((s, t) => s + E.humor[t], 0) / (meus.length || 1);
    const vozes = E.voz?.[j] ? Object.values(E.voz[j]) : [55];
    return Math.round((humor * 100 + vozes.reduce((s, v) => s + v, 0) / vozes.length) / 2);
  };
  const anunciar = (texto, cor, grave) => {
    registrar(texto); Epico.verso(texto, grave ? "luto" : "");
    if (grave) Epico.cartao("Plantão", texto, cor, true);
  };
  const decidir = async (j, pergunta, inclinacao) => window.Conselho ? Conselho.decidir(j, pergunta, inclinacao) : inclinacao;

  /* ---------- chefes de governo: envelhecem e são substituídos ---------- */
  function envelhecer() {
    const m = estado(), virouAno = E.turno % 4 === 0;  // 4 turnos = um ano de vida de um chefe
    for (const j of IDS) {
      if (!vivo(j)) continue;
      const c = m.chefes[j];
      if (virouAno) c.idade += 2;
      if (c.idade >= 60 && Math.random() < (c.idade - 58) * .015) {
        const antigo = c.nome, idade = c.idade;
        Object.assign(c, { nome: novoNome(antigo), idade: 22 + Math.floor(Math.random() * 20), desde: E.turno });
        anunciar(`🕯 ${JOG[j].nome}: ${antigo} se despede aos ${idade} dias de vida e ${c.nome} assume o governo.`, JOG[j].cor, false);
      }
    }
  }

  /* ---------- golpe ---------- */
  async function golpe(j) {
    const m = estado(), a = apoio(j);
    if (a >= 38 || E.turno - (m.chefes[j].golpe || 0) < 6 || Math.random() > .3 - .04 * nivel(j, "imprensa")) return false;
    m.chefes[j].golpe = E.turno;
    const jogo = E, rival = novoNome(m.chefes[j].nome);
    const sim = await decidir(j, `Golpe: ${rival} deve tomar o poder de ${m.chefes[j].nome}?`, a < 28);
    if (E !== jogo || !vivo(j)) return true;
    if (sim) {
      Object.assign(m.chefes[j], { nome: rival, idade: 25 + Math.floor(Math.random() * 25), desde: E.turno });
      const gov = E.arsenal?.gov?.[j];
      if (gov && gov.tipo === "moderado") Object.assign(gov, { tipo: "duro", lider: `General ${rival}`, desde: E.turno, lancou: 0 });
      E.acucar[j] = Math.floor(E.acucar[j] * .7);
      terr(j).forEach(t => mudarHumor(t, -.05));
      anunciar(`⚔ GOLPE — ${JOG[j].nome}: ${rival} toma o poder. O tesouro encolhe.`, JOG[j].cor, true);
    } else {
      terr(j).forEach(t => mudarHumor(t, .06));
      anunciar(`🏛 ${JOG[j].nome}: o golpe de ${rival} é rejeitado; o povo volta às ruas para apoiar o governo.`, JOG[j].cor, false);
    }
    desenhar();
    return true;
  }

  /* ---------- investimentos ---------- */
  function investir(j, area) {
    const m = estado(), n = m.inv[j][area];
    if (n >= MAXIMO || E.acucar[j] < custo(n) || !vivo(j)) return false;
    E.acucar[j] -= custo(n); m.inv[j][area]++;
    registrar(`${AREAS[area].icone} ${JOG[j].nome} investe em ${AREAS[area].nome.toLowerCase()} (nível ${n + 1}).`);
    return true;
  }
  async function planejar(j) {
    const livres = Object.keys(AREAS).filter(a => nivel(j, a) < MAXIMO && E.acucar[j] >= custo(nivel(j, a)) + 6);
    if (livres.length < 2) return false;
    const a = sorteio(livres), b = sorteio(livres.filter(x => x !== a)), jogo = E;
    const precisa = x => (x === "comida" && E.acucar[j] < 20) || (x === "defesa" && terr(j).length < 12) || (x === "imprensa" && apoio(j) < 50);
    const sim = await decidir(j, `Investir em ${AREAS[a].nome.toLowerCase()} (em vez de ${AREAS[b].nome.toLowerCase()})?`, precisa(a) || !precisa(b));
    if (E === jogo && investir(j, sim ? a : b)) desenhar();
    return true;
  }
  function renderInvestimentos(j) {
    const m = estado();
    E.ciencia = E.ciencia || [0, 0, 0, 0];
    E.ciencia[j] += Math.floor(nivel(j, "ciencia") / 2);
    if (Math.random() < .08 * nivel(j, "saude")) {
      const t = proprias(j).slice().sort((a, b) => E.moscas[a] - E.moscas[b])[0];
      if (t) E.moscas[t]++;
    }
    if (nivel(j, "imprensa")) terr(j).forEach(t => mudarHumor(t, .004 * nivel(j, "imprensa")));
    const rivais = IDS.filter(k => k !== j && vivo(k));
    if (!nivel(j, "espionagem") || !rivais.length) return;
    const r = rivais.sort((a, b) => E.ciencia[b] - E.ciencia[a])[0];
    if (Math.random() >= .07 * nivel(j, "espionagem")) return;
    if (Math.random() < .12 * nivel(r, "espionagem")) return registrar(`🕵 ${JOG[r].nome} prende uma espiã de ${JOG[j].nome}.`);
    if (m.atomo[r].etapa > 0 && m.atomo[r].pronta > E.turno) {
      m.atomo[r].pronta += 2;
      registrar(`🕵 Espiãs de ${JOG[j].nome} sabotam o programa atômico de ${JOG[r].nome}: 2 turnos de atraso.`);
    } else if (E.ciencia[r] >= 2) {
      E.ciencia[r] -= 2; E.ciencia[j] += 2;
      registrar(`🕵 Espiãs de ${JOG[j].nome} copiam estudos de ${JOG[r].nome} (+2 de ciência).`);
    }
  }

  /* ---------- comércio e embargo ---------- */
  function lacar(j, k, tipo) {
    const m = estado(), id = chave(j, k);
    if (tipo === null) delete m.laco[id]; else m.laco[id] = { tipo, de: j, turno: E.turno };
    if (tipo === "comercio") anunciar(`🚢 ${JOG[j].nome} e ${JOG[k].nome} abrem comércio: +1 de açúcar por turno para cada.`, JOG[j].cor, false);
    else if (tipo === "embargo") anunciar(`⛔ ${JOG[j].nome} decreta embargo contra ${JOG[k].nome}: −2 de açúcar por turno para o alvo, −1 para quem decreta.`, JOG[j].cor, false);
    else registrar(`🕊 ${JOG[j].nome} e ${JOG[k].nome} encerram o acordo ou o embargo.`);
  }
  async function diplomacia(j) {
    const outros = IDS.filter(k => k !== j && vivo(k));
    if (!outros.length) return false;
    const k = sorteio(outros), laco = estado().laco[chave(j, k)], jogo = E;
    const maior = terr(k).length > terr(j).length + 6;
    if (!laco) {
      const tipo = maior ? "embargo" : "comercio";
      const sim = await decidir(j, `${tipo === "embargo" ? "Decretar embargo contra" : "Abrir comércio com"} ${JOG[k].nome}?`, true);
      if (E === jogo && sim && vivo(k)) lacar(j, k, tipo);
    } else if (laco.tipo === "embargo" && laco.de === j && E.turno - laco.turno >= 6) {
      const sim = await decidir(j, `Suspender o embargo contra ${JOG[k].nome}?`, !maior);
      if (E === jogo && sim) lacar(j, k, null);
    } else return false;
    if (E === jogo) desenhar();
    return true;
  }
  const comercioDe = j => IDS.reduce((s, k) => {
    const l = k !== j && E.mundo2?.laco?.[chave(j, k)];
    if (!l || !vivo(k)) return s;
    return s + (l.tipo === "comercio" ? 1 : l.de === j ? -1 : -2);
  }, 0);
  const rendaAntes = window.extraRenda;
  window.extraRenda = j => (rendaAntes?.(j) || 0) + Math.floor(nivel(j, "comida") / 2) + (j < 3 ? comercioDe(j) : 0);

  /* ---------- programa atômico em etapas (caminho a mais; a compra direta continua valendo) ---------- */
  function avancar(j) {
    const m = estado(), p = m.atomo[j], e = ETAPAS[p.etapa];
    E.ciencia = E.ciencia || [0, 0, 0, 0];
    if (!apocalipse() || !e || p.pronta > E.turno || E.acucar[j] < e.acucar || E.ciencia[j] < e.ciencia || !vivo(j)) return false;
    E.acucar[j] -= e.acucar; E.ciencia[j] -= e.ciencia;
    p.etapa++; p.pronta = E.turno + TURNOS_ETAPA;
    anunciar(`⚛ ${JOG[j].nome} começa a etapa ${p.etapa} de 3 do programa atômico: ${e.nome.toLowerCase()}.`, JOG[j].cor, false);
    return true;
  }
  function concluir(j) {
    const p = estado().atomo[j];
    if (p.etapa < 3 || p.pronta > E.turno) return;
    p.etapa = 0; E.nucleares[j]++;
    anunciar(`☢ ${JOG[j].nome}: programa atômico concluído, uma bomba nuclear no estoque.`, JOG[j].cor, true);
  }
  async function programa(j) {
    const p = estado().atomo[j], e = ETAPAS[p.etapa], gov = E.arsenal?.gov?.[j]?.tipo;
    // só governo que não é moderado pensa nisso
    if (!apocalipse() || !e || !gov || gov === "moderado" || E.nucleares[j] > 0 || p.pronta > E.turno || E.acucar[j] < e.acucar + 4 || (E.ciencia?.[j] || 0) < e.ciencia) return false;
    const jogo = E, sim = await decidir(j, `Avançar o programa atômico (${e.nome.toLowerCase()})?`, gov === "extremo");
    if (E === jogo && sim && avancar(j)) desenhar();
    return true;
  }

  /* ---------- turno ---------- */
  async function governo(j) {
    const jogo = E;
    if (await golpe(j) || E !== jogo) return;
    if ((E.turno + j) % 2) return;              // uma pauta a cada dois turnos, para não entupir o cérebro
    const pauta = (E.turno + j) % 6;
    if (pauta === 0 && await programa(j)) return;
    if (pauta === 2 && await diplomacia(j)) return;
    if (E === jogo) await planejar(j);
  }
  const turnoAntes = inicioDeTurno;
  inicioDeTurno = j => {
    turnoAntes(j);
    if (!E || E.fim !== null) return;
    estado();
    if (j === 0 && E.turno > 1) envelhecer();
    if (j > 2 || !vivo(j) || E.turno < 2) return;
    renderInvestimentos(j);
    concluir(j);
    if (!gente(j)) governo(j);
  };

  /* defesa investida: o bônus vale só para o território atacado, durante a batalha */
  let atacado = null;
  const bonusAntes = Epico.bonus;
  Epico.bonus = (t, j) => bonusAntes(t, j) + (t === atacado ? nivel(j, "defesa") : 0);
  const lutarAntes = lutar;
  lutar = async (de, para) => {
    if (!de || !para || E.dono[de] === E.dono[para]) return lutarAntes(de, para);
    const j = E.dono[de], k = E.dono[para], l = E.mundo2?.laco?.[chave(j, k)];
    atacado = para;
    try {
      const antes = E.moscas[de] + E.moscas[para];
      const r = await lutarAntes(de, para);
      // guerra rompe o comércio
      if (l?.tipo === "comercio" && E.moscas[de] + E.moscas[para] !== antes && E.mundo2.laco[chave(j, k)] === l) {
        delete E.mundo2.laco[chave(j, k)];
        registrar(`🚢 O ataque rompe o comércio entre ${JOG[j].nome} e ${JOG[k].nome}.`);
      }
      return r;
    } finally { atacado = null; }
  };

  /* ---------- tela ---------- */
  const estilo = document.createElement("style");
  estilo.textContent = `#m2chefes,#m2lacos,#m2atomo{font-size:12px;margin:4px 0}
    #m2inv,#m2com{display:flex;flex-wrap:wrap;gap:4px}#m2inv button,#m2com button,#m2bomba button{margin:0;padding:5px 8px;font-size:12px}`;
  document.head.append(estilo);
  const secao = document.createElement("section");
  secao.innerHTML = `<h2>🏛 Governo e nação</h2><div id="m2chefes"></div>
    <div class="rotuloGrupo">Investir no seu país</div><div id="m2inv"></div>
    <div class="rotuloGrupo">Comércio e embargo</div><div id="m2lacos"></div><div id="m2com"></div>
    <div class="rotuloGrupo">Programa atômico (modo Apocalipse)</div><div id="m2atomo"></div><div id="m2bomba"></div>
    <small>Idades, golpes, investimentos, embargo e programa atômico são regra do jogo. Quando uma colônia do computador decide, quem vota é o cérebro (veja o Conselho das moscas).</small>`;
  const dir = document.querySelector(".dir");
  dir.insertBefore(secao, dir.children[4] || null);

  const linha = (pai, texto, cor) => { const d = document.createElement("div"); d.textContent = texto; if (cor) d.style.color = cor; $(pai).append(d); };
  const desenharAntes = desenhar;
  desenhar = () => {
    desenharAntes();
    if (!E) return;
    const m = estado(), travado = ocupado || !!E.auto || !!E.vez || E.fim !== null || !vivo(0);
    for (const id of ["m2chefes", "m2inv", "m2lacos", "m2com", "m2atomo", "m2bomba"]) $(id).textContent = "";
    for (const j of IDS) if (vivo(j)) linha("m2chefes", `${JOG[j].nome}: ${m.chefes[j].nome}, ${m.chefes[j].idade} dias · apoio popular ${apoio(j)}%`, JOG[j].cor);
    for (const [a, x] of Object.entries(AREAS)) {
      const n = nivel(0, a);
      botao(`${x.icone} ${x.nome} ${n}/${MAXIMO}${n < MAXIMO ? ` (${custo(n)} 🍬)` : ""}`, () => { if (investir(0, a)) desenhar(); }, travado || n >= MAXIMO || E.acucar[0] < custo(n), "m2inv");
      $("m2inv").lastChild.title = x.texto;
    }
    for (const [id, l] of Object.entries(m.laco)) {
      const [a, b] = id.split("-").map(Number);
      if (vivo(a) && vivo(b)) linha("m2lacos", l.tipo === "comercio" ? `🚢 ${JOG[a].nome} ⇄ ${JOG[b].nome}` : `⛔ ${JOG[l.de].nome} embarga ${JOG[l.de === a ? b : a].nome}`);
    }
    for (const k of [1, 2]) {
      if (!vivo(k)) continue;
      const l = m.laco[chave(0, k)];
      if (l && !(l.tipo === "embargo" && l.de !== 0)) botao(`🕊 Encerrar ${l.tipo === "comercio" ? "comércio" : "embargo"}: ${JOG[k].nome}`, () => { lacar(0, k, null); desenhar(); }, travado, "m2com");
      if (!l) {
        // o outro lado só aceita comércio se o cérebro dele votar SIM
        botao(`🚢 Propor comércio: ${JOG[k].nome}`, async () => {
          const jogo = E, sim = await decidir(k, `Aceitar o comércio proposto por ${JOG[0].nome}?`, terr(0).length <= terr(k).length + 4);
          if (E !== jogo) return;
          if (sim && !m.laco[chave(0, k)]) lacar(0, k, "comercio"); else registrar(`🚢 ${JOG[k].nome} recusa o comércio.`);
          desenhar();
        }, travado, "m2com");
      }
      if (!l || l.tipo !== "embargo") botao(`⛔ Embargar ${JOG[k].nome}`, () => { lacar(0, k, "embargo"); desenhar(); }, travado, "m2com");
    }
    const p = m.atomo[0], e = ETAPAS[p.etapa];
    for (const j of IDS) if (vivo(j) && m.atomo[j].etapa) linha("m2atomo", `${JOG[j].nome}: etapa ${m.atomo[j].etapa}/3${m.atomo[j].pronta > E.turno ? `, faltam ${m.atomo[j].pronta - E.turno} turno(s)` : ""}`, JOG[j].cor);
    if (!apocalipse()) linha("m2atomo", "Ligue o modo Apocalipse para abrir o programa.");
    else if (e) botao(`⚛ ${e.nome} (${e.acucar} 🍬${e.ciencia ? `, ${e.ciencia} ciência` : ""})`, () => { if (avancar(0)) desenhar(); },
      travado || p.pronta > E.turno || E.acucar[0] < e.acucar || (E.ciencia?.[0] || 0) < e.ciencia, "m2bomba");
  };

  const guia = document.createElement("details");
  guia.innerHTML = "<summary><b>Governo, investimentos, comércio e programa atômico</b></summary>" +
    "<p>Cada colônia tem uma chefia de governo que envelhece e um dia é substituída. Com apoio popular abaixo de 38%, alguém pode tentar um golpe.</p>" +
    "<p><b>Investimentos</b> (até nível 5): " + Object.values(AREAS).map(a => `${a.icone} ${a.nome} (${a.texto})`).join("; ") + ".</p>" +
    "<p><b>Comércio</b> rende +1 a cada lado e acaba se houver ataque. <b>Embargo</b> tira 2 do alvo e 1 de quem decreta.</p>" +
    "<p><b>Programa atômico:</b> três etapas de 2 turnos; no fim entra uma bomba nuclear no estoque. Espiãs podem atrasar. Tudo isto é regra do jogo.</p>";
  $("ajuda").append(guia);
  window.Nacao = { estado, investir, lacar, avancar, apoio, AREAS, ETAPAS, MAXIMO, custo, nivel, decidir };
  if (E) desenhar();
})();
