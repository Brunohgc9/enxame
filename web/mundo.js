/* Um mundo parecido com o nosso: acontecimentos, Assembleia dos Enxames com votações e comércio. */
(() => {
  const ENXAMES = () => [0, 1, 2].filter(j => terr(j).length);
  const humor = (lista, d) => lista.forEach(t => mudarHumor(t, d));
  const algum = () => sorteio(Object.keys(MAPA));
  const perder = (t, n) => { E.moscas[t] = Math.max(1, E.moscas[t] - n); };

  /* cada acontecimento devolve a manchete */
  const EVENTOS = [
    () => { const t = algum(), zona = [t, ...viz[t]]; zona.forEach(z => perder(z, 2)); humor(zona, -.08); return ["🦠 Epidemia", `Um fungo se espalha a partir de ${MAPA[t].nome}. Vizinhos perdem moscas.`]; },
    () => { const c = sorteio(Object.keys(CONT)), z = Object.keys(MAPA).filter(t => MAPA[t].cont === c); z.forEach(t => { if (E.oper[t]) E.oper[t]--; }); humor(z, -.06); return ["🌵 Grande seca", `A fruta murcha em ${CONT[c][0]}: operárias somem e o humor cai.`]; },
    () => { ENXAMES().forEach(j => E.acucar[j] += 5); return ["🍑 Supersafra", "Pêssegos caídos por toda parte: +5 de açúcar para cada enxame."]; },
    () => { const t = algum(); perder(t, Math.ceil(E.moscas[t] / 2)); if (E.forte) E.forte[t] = 0; E.caca[t] = 0; return ["🌋 Terremoto", `${MAPA[t].nome} é sacudido: metade das moscas e todas as defesas se perdem.`]; },
    () => { const t = algum(); perder(t, 3); viz[t].forEach(v => { E.moscas[v]++; mudarHumor(v, -.04); }); return ["🧳 Refugiadas", `Moscas deixam ${MAPA[t].nome} e pedem abrigo aos vizinhos.`]; },
    () => { ENXAMES().forEach(j => humor(terr(j), .07)); return ["🎉 Jogos do Enxame", "Uma trégua de festa: o humor sobe no mundo inteiro."]; },
    () => { const j = sorteio(ENXAMES()); E.ciencia = E.ciencia || [0, 0, 0, 0]; E.ciencia[j] += 6; return ["💡 Descoberta", `Uma larva prodígio das ${JOG[j].nome} rende +6 de ciência.`]; },
    () => { ENXAMES().forEach(j => E.acucar[j] = Math.floor(E.acucar[j] * .65)); return ["📉 Quebra do mercado de néctar", "Todos perdem 35% do açúcar guardado."]; },
    () => { const j = ENXAMES().sort((a, b) => terr(b).length - terr(a).length)[0]; humor(terr(j), -.08); return ["✊ Greve geral", `As operárias das ${JOG[j].nome}, o maior império, cruzam as asas.`]; },
    () => { const t = algum(); E.moscas[t] += 4; return ["🌠 Migração", `Uma nuvem de moscas chega a ${MAPA[t].nome}: +4 soldadas.`]; },
  ];

  /* Assembleia: resoluções valem por alguns turnos */
  const RESOLUCOES = {
    armas: { nome: "Banir armas químicas e nucleares", texto: "quem usar paga 12 de açúcar e perde humor", turnos: 9, voto: j => !(E.gases[j] || E.nucleares[j]) },
    paz:   { nome: "Cessar-fogo mundial", texto: "ninguém ataca no próximo turno", turnos: 1, voto: j => terr(j).length <= 14 },
    ajuda: { nome: "Fundo humanitário", texto: "cada enxame paga 4 de açúcar e o humor do mundo sobe", turnos: 1, voto: j => E.acucar[j] >= 8 && media(j) < .65, aplica: () => ENXAMES().forEach(j => { E.acucar[j] = Math.max(0, E.acucar[j] - 4); humor(terr(j), .09); }) },
    sanc:  { nome: "Sanções contra o maior império", texto: "o líder produz metade do açúcar por 3 turnos", turnos: 3, voto: j => j !== lider(), aplica: () => { E.crise[lider()] = Math.max(E.crise[lider()], 3); } },
    livre: { nome: "Livre comércio de néctar", texto: "+2 de açúcar por turno para todos", turnos: 6, voto: j => j !== lider() || Math.random() < .5 },
  };
  const media = j => { const l = terr(j); return l.reduce((s, t) => s + E.humor[t], 0) / (l.length || 1); };
  const lider = () => ENXAMES().sort((a, b) => terr(b).length - terr(a).length)[0];
  const vigente = k => (E.leis?.[k] || 0) >= E.turno;

  async function votar(meuVoto) {
    const v = E.votacao;
    if (!v) return;
    E.votacao = null;
    const r = RESOLUCOES[v.k], jogo = E, votos = [];
    for (const j of ENXAMES()) {
      // o interesse do enxame vira a dose de açúcar de cada lado; quem vota é o cérebro
      const interesse = !!r.voto(j);
      votos.push([j, j === 0 && meuVoto !== null ? meuVoto
        : await (window.Conselho?.decidir(j, `Assembleia: ${r.nome}?`, interesse) ?? interesse)]);
    }
    if (E !== jogo) return;  // começaram outro jogo enquanto as moscas pensavam
    const sim = votos.filter(x => x[1]).length, passou = sim * 2 > votos.length;
    const detalhe = votos.map(([j, s]) => `${JOG[j].nome}: ${s ? "sim" : "não"}`).join(", ");
    const manchete = `🏛 Assembleia: "${r.nome}" ${passou ? "APROVADA" : "rejeitada"} (${detalhe}).`;
    registrar(manchete); noticia(manchete);
    Epico.verso(manchete, passou ? "gloria" : "");
    if (passou) { E.leis = E.leis || {}; E.leis[v.k] = E.turno + r.turnos; r.aplica?.(); }
    desenhar();
  }

  function noticia(texto) {
    E.noticias = E.noticias || [];
    E.noticias.unshift(`T${E.turno} · ${texto}`);
    E.noticias.length = Math.min(E.noticias.length, 12);
  }

  function mundoGira() {
    if (E.votacao) votar(null);  // não votou: o seu enxame segue o próprio interesse
    if (vigente("livre")) ENXAMES().forEach(j => E.acucar[j] += 2);
    if (E.turno % 5 === 0) {
      const k = sorteio(Object.keys(RESOLUCOES));
      E.votacao = { k };
      if (E.auto) votar(null);
      else Epico.cartao("A Assembleia dos Enxames se reúne", `Em votação: ${RESOLUCOES[k].nome}. Vote no painel "Mundo".`, "#9fd0ff");
    } else if (Math.random() < .4) {
      const [titulo, texto] = sorteio(EVENTOS)();
      noticia(`${titulo}: ${texto}`); registrar(`${titulo}. ${texto}`); Epico.verso(`${titulo}. ${texto}`, "");
      Epico.cartao(titulo, texto, "#ffd48a");
      window.Visao?.evento?.(titulo);
    }
  }
  const turnoAntes = inicioDeTurno;
  inicioDeTurno = j => { turnoAntes(j); if (j === 0 && E.turno > 1) mundoGira(); };

  const lutarAntes = lutar;
  lutar = async (de, para) => {
    if (vigente("paz") && de && E.dono[de] < 3) {
      if (E.dono[de] === 0 && !E.auto) registrar("🕊 Cessar-fogo da Assembleia: não há ataques neste turno.");
      return true;
    }
    return lutarAntes(de, para);
  };
  function punir(j) {
    if (!vigente("armas")) return;
    E.acucar[j] = Math.max(0, E.acucar[j] - 12); humor(terr(j), -.08);
    const texto = `🏛 ${JOG[j].nome} viola o banimento de armas: −12 🍬 e revolta popular.`;
    registrar(texto); noticia(texto);
  }
  const gasAntes = lancarGas, nukeAntes = lancarNuclear;
  lancarGas = async (de, para) => { const j = E.dono[de], ok = await gasAntes(de, para); if (ok) punir(j); return ok; };
  lancarNuclear = async (de, para) => { const j = E.dono[de], ok = await nukeAntes(de, para); if (ok) punir(j); return ok; };

  const secao = document.createElement("section");
  secao.innerHTML = "<h2>🌐 Mundo</h2><div id='votacao'></div><div id='leis' style='font-size:12px'></div><div id='noticias' style='font-size:12px;max-height:150px;overflow:auto;margin-top:6px'></div>";
  const dir = document.querySelector(".dir");
  dir.insertBefore(secao, dir.children[3] || null);
  const desenharAntes = desenhar;
  desenhar = () => {
    desenharAntes();
    const caixa = $("votacao"); caixa.textContent = "";
    if (E.votacao && E.fim === null) {
      const r = RESOLUCOES[E.votacao.k], p = document.createElement("div");
      p.textContent = `Em votação: ${r.nome} (${r.texto}).`;
      caixa.append(p);
      botao("👍 Voto sim", () => votar(true), ocupado, "votacao");
      botao("👎 Voto não", () => votar(false), ocupado, "votacao");
    }
    const ativas = Object.keys(RESOLUCOES).filter(vigente);
    $("leis").textContent = ativas.length ? "Em vigor: " + ativas.map(k => RESOLUCOES[k].nome).join("; ") : `Próxima Assembleia no turno ${Math.ceil((E.turno + 1) / 5) * 5}.`;
    const n = $("noticias"); n.textContent = "";
    (E.noticias || []).forEach(x => { const d = document.createElement("div"); d.textContent = x; d.style.margin = "3px 0"; n.append(d); });
  };
  window.Mundo = { EVENTOS, votar, RESOLUCOES };
  desenhar();
})();
