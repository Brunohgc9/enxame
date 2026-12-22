/* A epopeia: heroínas com nome, crônica em cantos, cartões de cinema e a "linha de raciocínio"
   de cada mosca. As heroínas e a narração são do jogo; o raciocínio vem dos disparos simulados. */
const Epico = (() => {
  const NOMES = ("Zumira Calíope Dorotéia Asafina Melíflua Berenice Ventania Ofélia Tromboa Iracema Cassandra Nectarina " +
    "Aurora Belona Vespertina Libélia Ariadne Sibila Moema Petronília Andorinha Quitéria Temístia Jurema").split(" ");
  const EPITETOS = ["a de Asas de Bronze", "a Que Não Recua", "a de Mil Olhos", "a Domadora de Ventos", "a Filha do Açúcar",
    "a Errante", "a de Tromba Veloz", "a Guardiã", "a Insone", "a Que Voltou do Mel"];
  const ROMANOS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX"];
  const TITULOS = ["A partilha do mundo", "O primeiro sangue", "As fronteiras ardem", "A cólera dos enxames", "Os dias sem sol",
    "A longa travessia", "O cerco", "Os que não voltaram", "A vez dos rebeldes", "O juízo do açúcar"];
  let heroinas = {}, caidas = [], usados = 0, canto = 0, fila = Promise.resolve();
  const $ = id => document.getElementById(id);
  const um = l => l[Math.floor(Math.random() * l.length)];

  function verso(texto, classe = "") {
    const p = document.createElement("div");
    p.textContent = texto; p.className = classe;
    $("cronica").prepend(p);
    while ($("cronica").children.length > 120) $("cronica").lastChild.remove();
  }

  /* Toque curto de tambor e metais para os cartões. */
  let audio = null;
  function fanfarra(grave) {
    if (!$("som").checked) return;
    try {
      audio = audio || new AudioContext();
      const agora = audio.currentTime;
      (grave ? [65, 98, 131] : [196, 247, 294]).forEach((f, k) => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.type = "sawtooth"; o.frequency.value = f;
        g.gain.setValueAtTime(0, agora + k * .12);
        g.gain.linearRampToValueAtTime(.03, agora + k * .12 + .05);
        g.gain.exponentialRampToValueAtTime(.001, agora + 1.8);
        o.connect(g).connect(audio.destination); o.start(agora + k * .12); o.stop(agora + 1.9);
      });
    } catch (e) { /* sem áudio: segue mudo */ }
  }

  /* Cartão de cinema: um de cada vez, sem bloquear os cliques. */
  function cartao(titulo, sub, cor = "#e8c468", grave = false) {
    fila = fila.then(() => new Promise(ok => {
      const c = $("cartao");
      c.querySelector("b").textContent = titulo; c.querySelector("b").style.color = cor;
      c.querySelector("span").textContent = sub;
      c.classList.add("ativo"); fanfarra(grave);
      setTimeout(() => { c.classList.remove("ativo"); setTimeout(ok, 450); }, 2200);
    }));
  }

  function novo() {
    heroinas = {}; caidas = []; usados = 0; canto = 0; fila = Promise.resolve();
    $("cronica").textContent = ""; $("pensamentos").textContent = ""; $("heroinas").textContent = "";
    $("cartao").classList.remove("ativo");
    turno(1);
  }

  function turno(n) {
    if (n !== 1 && (n - 1) % 3) return;
    const t = `Canto ${ROMANOS[canto % ROMANOS.length]}: ${TITULOS[canto % TITULOS.length]}`;
    canto++;
    verso(t, "canto");
    cartao(t, canto === 1 ? "Três enxames, um só mundo e pouco açúcar." : "A guerra continua.");
  }

  function listar() {
    const el = $("heroinas"); el.textContent = "";
    const vivas = Object.entries(heroinas).sort((a, b) => b[1].glorias - a[1].glorias);
    for (const [t, h] of vivas.slice(0, 8)) {
      const d = document.createElement("div");
      d.textContent = `🎖 ${h.nome} (${MAPA[t].nome}): ${h.glorias} vitória(s)`;
      d.style.color = JOG[h.dono].cor;
      el.append(d);
    }
    if (caidas.length) {
      const d = document.createElement("div");
      d.textContent = `⚱ Caídas: ${caidas.slice(-6).map(h => h.nome).join("; ")}`;
      el.append(d);
    }
    if (!el.children.length) el.textContent = "Nenhuma ainda: a glória nasce na primeira batalha.";
  }

  /* +4 Hz de estímulo para quem luta ao lado de uma heroína. */
  const bonus = (t, dono) => heroinas[t] && heroinas[t].dono === dono ? 4 : 0;
  const nomeDe = t => heroinas[t] ? heroinas[t].nome : null;

  function cair(t, como) {
    const h = heroinas[t]; if (!h) return;
    delete heroinas[t]; caidas.push(h);
    verso(`Ai de ${h.nome}! Caiu em ${MAPA[t].nome}, ${como}, depois de ${h.glorias} vitória(s).`, "luto");
    cartao(`${h.nome} caiu`, `${MAPA[t].nome} chora a sua campeã.`, "#c9ced6", true);
    listar();
  }

  /* Depois de cada batalha: quem venceu ganha glória, quem perdeu pode perder a campeã. */
  function batalha({ de, para, donoDe, donoPara, a, d, r, atacanteVence, perda, conquista }) {
    const ganhou = atacanteVence ? de : para, perdeu = atacanteVence ? para : de;
    const dono = atacanteVence ? donoDe : donoPara;
    const verbo = um(atacanteVence ? ["rompeu as linhas de", "desabou como tempestade sobre", "tomou o céu de"] : ["quebrou o assalto contra", "resistiu como rocha em", "devolveu ao mar os que vinham sobre"]);
    const quem = JOG[dono].nome === "Você" ? "O seu enxame" : `O enxame das ${JOG[dono].nome}`;
    verso(`${quem.replace("das Rebeldes", "dos Rebeldes")} ${verbo} ${MAPA[para].nome}. ${perda === 1 ? "Uma mosca não voltou" : perda + " moscas não voltaram"}.`);
    if (heroinas[perdeu] && (conquista && perdeu === para || Math.random() < .2 * perda)) cair(perdeu, conquista ? "defendendo o último favo" : "sob o peso das asas inimigas");
    if (heroinas[ganhou] && heroinas[ganhou].dono === dono) heroinas[ganhou].glorias++;
    else if (Math.random() < .5) {
      const nome = `${NOMES[usados % NOMES.length]}, ${um(EPITETOS)}`; usados++;
      heroinas[ganhou] = { nome, dono, glorias: 1 };
      verso(`Nasce uma heroína em ${MAPA[ganhou].nome}: ${nome}.`, "gloria");
      cartao(nome, `Uma heroína desperta em ${MAPA[ganhou].nome}.`, JOG[dono].cor);
    }
    if (conquista && atacanteVence && heroinas[de] && heroinas[de].dono === donoDe) {  // a campeã avança
      heroinas[para] = heroinas[de]; delete heroinas[de];
    }
    listar();
  }

  /* ---------- linha de raciocínio ---------- */
  const NT = { acetylcholine: "acetilcolina, que excita", gaba: "GABA, que freia", glutamate: "glutamato, que neste modelo freia", dopamine: "dopamina", serotonin: "serotonina", octopamine: "octopamina" };
  const nomeCel = n => n.nome && n.nome !== "nan" ? n.nome : "sem nome no atlas";

  function passos(lado) {
    const g = lado.grafo, saida = [];
    if (!g || !g.nos || !g.nos.length) return { saida: ["O sinal não chegou ao neurônio da tromba: nesta simulação não há caminho para mostrar."], fala: "Senti o doce, mas ele se perdeu dentro de mim. A tromba não saiu." };
    const gosto = g.nos.filter(n => n.tipo === 2), mn9 = g.nos.find(n => n.tipo === 3);
    if (gosto.length) saida.push(`Sentir: ${gosto.length} neurônios do gosto do caminho dispararam, o primeiro aos ${Math.min(...gosto.map(n => n.t))} ms.`);
    const meio = g.nos.filter(n => n.tipo === 0).sort((a, b) => a.t - b.t);
    const niveis = [...new Set(meio.map(n => n.nivel))].sort((a, b) => b - a);
    for (const nv of niveis.slice(-4)) {
      const grupo = meio.filter(n => n.nivel === nv), lider = grupo.slice().sort((a, b) => b.n - a.n)[0];
      saida.push(`Passar adiante (os ${grupo.length} neurônios a ${nv} passo(s) da tromba no mapa das conexões; o mais apressado disparou aos ${Math.min(...grupo.map(n => n.t))} ms): o que mais falou foi ${nomeCel(lider)}, ${lider.n} vez(es), usando ${NT[lider.nt] || "mensageiro não identificado"}.`);
    }
    const r = g.resumo;
    if (r) saida.push(`Duvidar: no cérebro todo, ${r.excita} neurônios que excitam e ${r.freia} que freiam dispararam.` +
      (r.freios.length ? ` Quem mais empurrou contra este caminho: ${r.freios.map(f => `${nomeCel(f)} (${f.sinapses} sinapses)`).join(", ")}.` : " Nenhum freio relevante sobre este caminho."));
    saida.push(mn9 && lado.mn9 ? `Decidir: a tromba (MN9) disparou pela primeira vez aos ${mn9.t} ms, ${lado.mn9} vez(es) em toda a rodada. Esse é o voto desta mosca.` : "Decidir: a tromba não disparou; o voto desta mosca é zero.");
    const fala = !lado.mn9 ? "Senti o doce, mas os freios venceram. Fiquei calada."
      : lado.mn9 >= 10 ? "Doce! O sinal desceu por mim como um rio e a tromba não quis parar."
        : lado.mn9 >= 4 ? "Provei o doce, hesitei um instante, e estiquei a tromba." : "Quase não fui. O doce mal venceu os meus freios.";
    return { saida, fala };
  }

  function pensamentos(rotulos, lados) {
    const el = $("pensamentos"); el.textContent = "";
    lados.forEach((lado, k) => {
      const { saida, fala } = passos(lado);
      const d = document.createElement("details"); d.open = k === 0;
      const s = document.createElement("summary");
      s.textContent = `${rotulos[k].titulo}: ${lado.mn9} · “${fala}”`; s.style.color = rotulos[k].cor;
      const ol = document.createElement("ol");
      saida.forEach(x => { const li = document.createElement("li"); li.textContent = x; ol.append(li); });
      d.append(s, ol); el.append(d);
    });
    const nota = document.createElement("small");
    nota.textContent = "A mosca não pensa em palavras: os passos são a leitura dos disparos simulados, e a frase entre aspas é uma tradução poética feita pelo jogo.";
    el.append(nota);
  }

  function fim(vencedor) {
    const nomes = Object.values(heroinas).filter(h => h.dono === vencedor).map(h => h.nome.split(",")[0]);
    const sub = `${nomes.length ? "Voltam para casa: " + nomes.slice(0, 4).join(", ") + ". " : ""}${caidas.length} heroína(s) não voltaram.`;
    verso(`Fim. ${JOG[vencedor].nome} herdam o mundo. ${sub}`, "canto");
    cartao(`${JOG[vencedor].nome} vencem a guerra`, sub, JOG[vencedor].cor);
  }

  return { novo, turno, batalha, pensamentos, cartao, verso, bonus, nomeDe, cair, fim };
})();
