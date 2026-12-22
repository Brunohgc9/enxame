/* A sociedade de cada enxame: líderes de comunidades com pautas, aprovação, protestos e eleições.
   Personagens e fé são inventados. Nenhuma comunidade é alvo de guerra: elas cobram, apoiam e protestam. */
(() => {
  const C = {
    orgulho:   { icone: "🏳️‍🌈", cargo: "Porta-voz do Orgulho", nomes: ["Íris Zumbidouro", "Ariel Asamansa", "Duda Furtacor"], bonus: "o humor sobe um pouco a cada turno", greve: "marchas derrubam o humor" },
    fe:        { icone: "🕯", cargo: "Guardiã da Fé do Grande Favo", nomes: ["Madre Celene", "Irmão Própolis", "Anciã Cera"], bonus: "+3 Hz de defesa", greve: "vigílias derrubam o humor" },
    operarias: { icone: "🛠", cargo: "Sindicato das Operárias", nomes: ["Tonha Pólen", "Bia Mandíbula", "Chico Favo"], bonus: "+3 de açúcar por turno", greve: "greve: −4 de açúcar por turno" },
    ciencia:   { icone: "🔬", cargo: "Reitora das Larvas Sábias", nomes: ["Dra. Ada Ocelo", "Dr. Nilo Antena", "Dra. Lia Sinapse"], bonus: "+2 de ciência por turno", greve: "a pesquisa para" },
    veteranas: { icone: "🎖", cargo: "Voz das Veteranas", nomes: ["Sargenta Brasa", "Cabo Ferrão", "Capitã Lume"], bonus: "+3 Hz de ataque", greve: "−3 Hz de ataque" },
    maes:      { icone: "🥚", cargo: "Porta-voz das Mães", nomes: ["Dona Aurora", "Dona Graça", "Dona Mel"], bonus: "+2 moscas de reforço", greve: "−2 moscas de reforço" },
    imprensa:  { icone: "📰", cargo: "Cronista-chefe", nomes: ["Vera Zunido", "Otto Manchete", "Nina Boletim"], bonus: "o moral inimigo cai um pouco", greve: "manchetes derrubam o humor" },
    jovens:    { icone: "🎺", cargo: "Voz da Juventude", nomes: ["Kika Voadora", "Téo Alado", "Sol Ninfa"], bonus: "+2 moscas de reforço", greve: "desertoras: −2 reforços" },
  };
  const ids = Object.keys(C);

  /* [texto, [ [botão, custo em açúcar, {aprovação}, efeito] ... ] ]; a 1ª opção é a que atende a pauta */
  const PAUTAS = {
    orgulho: [
      ["quer uma lei para toda mosca amar quem quiser e servir sem precisar se esconder.", [["Aprovar a lei", 0, { orgulho: 22, jovens: 6, imprensa: 4 }, { humor: .05 }], ["Adiar: há guerra", 0, { orgulho: -18, jovens: -6 }]]],
      ["pede apoio para a Festa do Orgulho.", [["Bancar a festa (4 🍬)", 4, { orgulho: 16, jovens: 6 }, { humor: .07 }], ["Sem verba este ano", 0, { orgulho: -10 }]]],
    ],
    fe: [
      ["pede uma trégua na Noite do Grande Favo.", [["Declarar trégua neste turno", 0, { fe: 22, maes: 10 }, { tregua: true, humor: .05 }], ["A guerra não espera", 0, { fe: -14 }]]],
      ["pede um santuário para velar as que não voltaram.", [["Erguer o santuário (6 🍬)", 6, { fe: 20, veteranas: 8 }, { humor: .04 }], ["Depois da guerra", 0, { fe: -12 }]]],
    ],
    operarias: [
      ["exige jornada menor na colheita.", [["Reduzir a jornada (perde 5 🍬)", 5, { operarias: 22 }, { humor: .03 }], ["Negar", 0, { operarias: -20 }]]],
      ["pede abrigos contra bombardeio nos campos.", [["Construir abrigos (7 🍬)", 7, { operarias: 18, maes: 6 }, { forte: 1 }], ["Não há verba", 0, { operarias: -14 }]]],
    ],
    ciencia: [
      ["pede verba para o laboratório.", [["Financiar (8 🍬)", 8, { ciencia: 22 }, { ciencia: 8 }], ["Cortar", 0, { ciencia: -18 }]]],
      ["quer abrir os dados das batalhas a todos os enxames.", [["Publicar os dados", 0, { ciencia: 18, imprensa: 8, veteranas: -8 }, { ciencia: 4 }], ["Manter segredo", 0, { ciencia: -10, veteranas: 6 }]]],
    ],
    veteranas: [
      ["pede cuidado para as feridas.", [["Abrir a enfermaria (5 🍬)", 5, { veteranas: 20, maes: 6 }, { moscas: 3 }], ["Que aguentem", 0, { veteranas: -18, maes: -6 }]]],
      ["quer que o enxame treine antes de marchar.", [["Treinar a tropa (4 🍬)", 4, { veteranas: 16 }, { forte: 1 }], ["Sem tempo", 0, { veteranas: -10 }]]],
    ],
    maes: [
      ["pede a promessa de não usar gás nem bomba nuclear.", [["Prometer", 0, { maes: 20, fe: 8, jovens: 8 }, { promessa: true }], ["Não prometo nada", 0, { maes: -18, fe: -6 }]]],
      ["pede creches para as larvas.", [["Abrir creches (5 🍬)", 5, { maes: 20 }, { moscas: 3 }], ["Negar", 0, { maes: -14 }]]],
    ],
    imprensa: [
      ["quer publicar o número de moscas perdidas na guerra.", [["Deixar publicar", 0, { imprensa: 22, maes: 8, veteranas: -6 }, { humor: -.04 }], ["Censurar", 0, { imprensa: -24, jovens: -8, orgulho: -4 }]]],
      ["pede uma coletiva sobre os rumos da guerra.", [["Dar a coletiva", 0, { imprensa: 14 }, { humor: .02 }], ["Sem comentários", 0, { imprensa: -10 }]]],
    ],
    jovens: [
      ["não quer ser convocada para a frente.", [["Reduzir a convocação (−3 moscas)", 0, { jovens: 22, maes: 10, veteranas: -8 }, { moscas: -3 }], ["Manter a convocação", 0, { jovens: -14 }]]],
      ["pede praças com flores para o fim de semana.", [["Plantar as flores (3 🍬)", 3, { jovens: 16, orgulho: 6 }, { humor: .05 }], ["Agora não", 0, { jovens: -8 }]]],
    ],
  };

  const limitar = v => Math.max(0, Math.min(100, v));
  function voz(j) {
    E.voz = E.voz || {};
    return E.voz[j] || (E.voz[j] = Object.fromEntries(ids.map(c => [c, 55])));
  }
  const nomeLider = (j, c) => C[c].nomes[j % 3];
  const alto = (j, c) => !!E.voz && !!E.voz[j] && E.voz[j][c] >= 70;
  const baixo = (j, c) => !!E.voz && !!E.voz[j] && E.voz[j][c] <= 30;
  const efeito = (j, c, v = 1) => alto(j, c) ? v : baixo(j, c) ? -v : 0;

  window.Sociedade = { alto, baixo, efeito, C, mudar: (j, c, d) => { voz(j)[c] = limitar(voz(j)[c] + d); } };

  /* ---------- efeitos nas regras ---------- */
  window.extraRenda = j => (alto(j, "operarias") ? 3 : baixo(j, "operarias") ? -4 : 0);
  window.extraReforcoSoc = j => efeito(j, "maes", 2) + efeito(j, "jovens", 2);

  function aplicar(j, opcao) {
    const [, custo, aprova, ef = {}] = opcao;
    E.acucar[j] = Math.max(0, E.acucar[j] - custo);
    for (const c in aprova) Sociedade.mudar(j, c, aprova[c]);
    const meus = terr(j);
    if (ef.humor) meus.forEach(t => mudarHumor(t, ef.humor));
    if (ef.ciencia) { E.ciencia = E.ciencia || [0, 0, 0, 0]; E.ciencia[j] += ef.ciencia; }
    if (ef.forte) { E.forte = E.forte || {}; meus.filter(t => viz[t].some(v => E.dono[v] !== j)).slice(0, 3).forEach(t => { E.forte[t] = Math.min(3, (E.forte[t] || 0) + 1); }); }
    if (ef.moscas > 0) for (let k = 0; k < ef.moscas && meus.length; k++) E.moscas[sorteio(meus)]++;
    if (ef.moscas < 0) for (let k = 0; k < -ef.moscas; k++) { const t = meus.slice().sort((a, b) => E.moscas[b] - E.moscas[a])[0]; if (t && E.moscas[t] > 1) E.moscas[t]--; }
    if (ef.tregua) { E.tregua = E.tregua || {}; E.tregua[j] = E.turno; }
    if (ef.promessa) { E.promessa = E.promessa || {}; E.promessa[j] = E.turno + 8; }
  }

  function decidir(i) {
    const p = E.pauta;
    if (!p) return;
    const opcao = PAUTAS[p.c][p.i][1][i];
    if (opcao[1] > E.acucar[0]) return;
    aplicar(0, opcao);
    const texto = `${C[p.c].icone} ${nomeLider(0, p.c)} (${C[p.c].cargo}): você escolheu "${opcao[0]}".`;
    registrar(texto); Epico.verso(texto, "");
    E.pauta = null;
    desenhar();
  }

  /* computador (e o vermelho no modo sozinho) respondem na hora, pela aprovação mais baixa */
  function responderSozinho(j) {
    const c = ids.slice().sort((a, b) => voz(j)[a] - voz(j)[b] + (Math.random() - .5) * 30)[0];
    const [texto, opcoes] = sorteio(PAUTAS[c]);
    const i = opcoes[0][1] <= E.acucar[j] && Math.random() < .8 ? 0 : 1;
    aplicar(j, opcoes[i]);
    pensar(j, `${C[c].icone} ${nomeLider(j, c)} ${texto} Resposta: "${opcoes[i][0]}".`);
  }

  function novaPauta() {
    if (E.pauta && E.turno - E.pauta.turno < 3) return;
    if (E.pauta) {  // ignorada
      Sociedade.mudar(0, E.pauta.c, -15);
      registrar(`${C[E.pauta.c].icone} ${nomeLider(0, E.pauta.c)} cansou de esperar resposta.`);
    }
    const c = sorteio(ids);
    E.pauta = { c, i: Math.floor(Math.random() * PAUTAS[c].length), turno: E.turno };
    Epico.cartao(`${C[c].icone} ${nomeLider(0, c)}`, `${C[c].cargo} ${PAUTAS[c][E.pauta.i][0]} Responda em "Vozes da sociedade".`, "#f2a7d8");
  }

  /* o amigo recebe as cobranças dos líderes dele, como você recebe as suas */
  function pautaDoAmigo(j) {
    const p = (E.pautaDe ||= {})[j];
    if (p && E.turno - p.turno < 3) return;
    if (p) window.Sociedade.mudar(j, p.c, -15);
    const c = sorteio(ids);
    E.pautaDe[j] = { c, i: Math.floor(Math.random() * PAUTAS[c].length), turno: E.turno };
  }
  window.Sociedade.pauta = j => {
    const p = E.pautaDe?.[j];
    return p ? { texto: `${nomeLider(j, p.c)}, ${C[p.c].cargo}, ${PAUTAS[p.c][p.i][0]}`, opcoes: PAUTAS[p.c][p.i][1].map(o => [o[0], o[1]]) } : null;
  };
  window.Sociedade.responder = (j, i) => {
    const p = E.pautaDe?.[j], o = p && PAUTAS[p.c][p.i][1][i];
    if (!o || o[1] > E.acucar[j]) return;
    aplicar(j, o);
    registrar(`${C[p.c].icone} ${JOG[j].nome} respondeu: "${o[0]}".`);
    delete E.pautaDe[j];
  };

  function viverSociedade(j) {
    if (!terr(j).length || j > 2) return;
    const v = voz(j), meus = terr(j);
    ids.forEach(c => { v[c] = limitar(v[c] + (v[c] > 55 ? -2 : v[c] < 55 ? 3 : 0)); });  // o tempo acalma
    const humor = d => meus.forEach(t => mudarHumor(t, d));
    if (alto(j, "orgulho")) humor(.02);
    for (const c of ["orgulho", "fe", "imprensa"]) if (baixo(j, c)) humor(-.015);
    if (alto(j, "imprensa")) Object.keys(MAPA).filter(t => E.dono[t] !== j).forEach(t => mudarHumor(t, -.01));
    const emGreve = ids.filter(c => baixo(j, c));
    if (emGreve.length && j === 0) registrar(`Protestos: ${emGreve.map(c => `${C[c].icone} ${nomeLider(j, c)} (${C[c].greve})`).join("; ")}.`);
    if (j === 0 && !E.auto) novaPauta();
    else if (gente(j)) pautaDoAmigo(j);
    else if (Math.random() < .35) responderSozinho(j);
    if (E.turno > 1 && E.turno % 8 === 0) eleicao(j);
  }

  function eleicao(j) {
    const media = ids.reduce((s, c) => s + voz(j)[c], 0) / ids.length;
    const quem = JOG[j].nome;
    if (media >= 50) {
      terr(j).forEach(t => mudarHumor(t, .08)); E.acucar[j] += 6;
      anunciarEleicao(`${quem}: o governo é reeleito`, `Aprovação média de ${Math.round(media)}%. O enxame celebra e a colheita rende 6 de açúcar a mais.`, JOG[j].cor, "gloria");
    } else {
      E.acucar[j] = Math.floor(E.acucar[j] * .6);
      terr(j).forEach(t => mudarHumor(t, -.1));
      ids.forEach(c => { voz(j)[c] = limitar(voz(j)[c] + 18); });
      if (E.pers && j > 0) E.pers[j] = sorteio(Object.keys(PERS));
      anunciarEleicao(`${quem}: o governo cai`, `Aprovação média de ${Math.round(media)}%. Um novo conselho assume, o tesouro encolhe e as ruas pedem mudança.`, "#ff9d5c", "luto");
    }
  }
  function anunciarEleicao(titulo, texto, cor, classe) {
    Epico.cartao(titulo, texto, cor, classe === "luto"); Epico.verso(`${titulo}. ${texto}`, classe); registrar(`🗳 ${titulo}. ${texto}`);
  }

  /* gás e bomba têm custo político, e quebrar promessa custa o dobro */
  function custoPolitico(j) {
    const quebrou = E.promessa && E.promessa[j] >= E.turno;
    const k = quebrou ? 2 : 1;
    for (const [c, d] of [["maes", -14], ["fe", -10], ["ciencia", -8], ["jovens", -10], ["imprensa", -6]]) Sociedade.mudar(j, c, d * k);
    if (quebrou) { E.promessa[j] = 0; registrar(`${JOG[j].nome} quebrou a promessa às mães.`); }
  }
  const gasAntes = lancarGas, nukeAntes = lancarNuclear;
  lancarGas = async (de, para) => { const j = E.dono[de], ok = await gasAntes(de, para); if (ok) custoPolitico(j); return ok; };
  lancarNuclear = async (de, para) => { const j = E.dono[de], ok = await nukeAntes(de, para); if (ok) { custoPolitico(j); custoPolitico(j); } return ok; };

  const turnoAntes = inicioDeTurno;
  inicioDeTurno = j => { turnoAntes(j); if (E.turno > 1) viverSociedade(j); };

  /* a trégua religiosa vale para quem a declarou */
  const lutarAntes = lutar;
  lutar = async (de, para) => {
    if (E.tregua && E.tregua[E.dono[de]] === E.turno) {
      if (E.dono[de] === 0 && !E.auto) registrar("Trégua do Grande Favo: o seu enxame prometeu não atacar neste turno.");
      return true;
    }
    return lutarAntes(de, para);
  };

  /* ---------- tela ---------- */
  const estilo = document.createElement("style");
  estilo.textContent = `.voz{display:grid;grid-template-columns:1.6em 1fr 74px;gap:6px;align-items:center;font-size:12px;margin:3px 0}
    .voz .barra{height:7px;background:#0f1b24;border-radius:4px;overflow:hidden}.voz .barra i{display:block;height:100%}
    #pauta{margin-bottom:8px;padding:8px;background:#3a2338;border-radius:6px;font-size:13px}#pauta:empty{display:none}`;
  document.head.append(estilo);
  const secao = document.createElement("section");
  secao.innerHTML = "<h2>🗣 Vozes da sociedade</h2><div id='pauta'></div><div id='vozes'></div>";
  document.querySelector(".dir").insertBefore(secao, document.querySelector(".dir").children[1]);

  const desenharAntes = desenhar;
  desenhar = () => {
    desenharAntes();
    const pauta = $("pauta"); pauta.textContent = "";
    if (E.pauta && !E.auto && E.fim === null) {
      const { c, i } = E.pauta, [texto, opcoes] = PAUTAS[c][i];
      const p = document.createElement("div");
      p.textContent = `${C[c].icone} ${nomeLider(0, c)}, ${C[c].cargo}, ${texto}`;
      pauta.append(p);
      opcoes.forEach((o, k) => botao(o[0], () => decidir(k), ocupado || o[1] > E.acucar[0], "pauta"));
    }
    const lista = $("vozes"); lista.textContent = "";
    ids.forEach(c => {
      const v = Math.round(voz(0)[c]), linha = document.createElement("div");
      linha.className = "voz";
      linha.title = `${C[c].cargo}. Apoio (70%+): ${C[c].bonus}. Protesto (30% ou menos): ${C[c].greve}.`;
      const icone = document.createElement("span"), nome = document.createElement("span"), barra = document.createElement("div"), cheio = document.createElement("i");
      icone.textContent = C[c].icone; nome.textContent = `${nomeLider(0, c)} · ${v}%${v >= 70 ? " ▲" : v <= 30 ? " ✊" : ""}`;
      barra.className = "barra"; cheio.style.width = v + "%"; cheio.style.background = v >= 70 ? "#5fcf80" : v <= 30 ? "#e0605a" : "#e8c468";
      barra.append(cheio); linha.append(icone, nome, barra); lista.append(linha);
    });
  };

  const guia = document.createElement("details");
  guia.innerHTML = "<summary><b>Vozes da sociedade e eleições</b></summary>" +
    "<p>Cada enxame tem líderes de comunidades: Orgulho, Fé do Grande Favo (inventada), Operárias, Ciência, Veteranas, Mães, Imprensa e Juventude. Eles trazem pautas; atender ou negar muda a aprovação.</p>" +
    "<p>Com 70% ou mais, a comunidade dá um bônus. Com 30% ou menos, protesta e atrapalha. Passe o mouse sobre um nome para ver os efeitos. A cada 8 turnos há eleição: com aprovação média abaixo de 50%, o governo cai.</p>";
  $("ajuda").append(guia);
  desenhar();
})();
