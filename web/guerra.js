/* Guerra completa: unidades, manobras, terreno, estações, linhas de suprimento e tecnologia.
   Tudo aqui muda a força do açúcar (Hz) ou o número de moscas. Quantas vezes a tromba estica continua sendo do cérebro. */
(() => {
  const UN = {
    tanque:  { icone: "🪲", nome: "Besouro blindado", custo: 7, max: 2, texto: "+4 Hz no ataque e na defesa" },
    artilha: { icone: "🎯", nome: "Artilharia de néctar", custo: 6, max: 2, texto: "antes do ataque, cada peça tem 30% de derrubar 1 defensora" },
    medica:  { icone: "⚕", nome: "Mosca médica", custo: 4, max: 2, texto: "cada uma tem 35% de salvar 1 baixa" },
    salto:   { icone: "🪂", nome: "Paraquedistas", custo: 6, max: 1, texto: "permite atacar a 2 territórios de distância" },
    forte:   { icone: "🏰", nome: "Trincheira", custo: 4, max: 3, texto: "+3 Hz na defesa por nível" },
  };
  const MANOBRAS = {
    frontal: { icone: "⚔", nome: "Frontal", texto: "sem bônus nem risco" },
    pinca:   { icone: "🦀", nome: "Pinça", texto: "+3 Hz para cada outro território seu que cerca o alvo (até +9)" },
    blitz:   { icone: "⚡", nome: "Blitz", texto: "+6 Hz; se perder, perde 1 mosca a mais" },
    cautela: { icone: "🐢", nome: "Cautelosa", texto: "−3 Hz; se perder, perde no máximo 1" },
    noturno: { icone: "🌙", nome: "Noturna", texto: "os dois lados com −8 Hz: o cérebro fica mais imprevisível" },
  };
  const TEC = {
    adubo:   { nome: "Adubo de fruta", custo: 10, texto: "+1 de açúcar a cada 2 operárias" },
    radar:   { nome: "Antenas de radar", custo: 12, texto: "+3 Hz na defesa em todo o país" },
    mandib:  { nome: "Mandíbulas reforçadas", custo: 14, texto: "+3 Hz no ataque" },
    medic:   { nome: "Medicina de campanha", custo: 14, texto: "25% de salvar uma baixa em qualquer batalha" },
    logist:  { nome: "Logística", custo: 16, texto: "isolamento não atrapalha e +2 moscas de reforço" },
    escudo:  { nome: "Escudo antinuclear", custo: 24, texto: "50% de interceptar uma bomba nuclear" },
  };
  const ESTACOES = [
    { icone: "🌸", nome: "Primavera", texto: "+1 reforço para todos" },
    { icone: "☀️", nome: "Verão", texto: "−4 Hz para atacar no deserto" },
    { icone: "🍂", nome: "Outono", texto: "+2 de açúcar de colheita" },
    { icone: "❄️", nome: "Inverno", texto: "−5 Hz para atacar na neve e −1 de açúcar" },
  ];
  const estacao = () => Math.floor(((E?.turno || 1) - 1) / 3) % 4;
  const bioma = t => {
    const y = MAPA[t].y, c = MAPA[t].cont;
    if (y < 75 || ["ala", "gro", "cno"].includes(t)) return "neve";
    if (["omd", "nil", "per", "mag", "auo", "est"].includes(t)) return "deserto";
    if (c === "as" || ["con", "sic", "ins", "les", "sud", "gui"].includes(t)) return "selva";
    return "campo";
  };

  function estado() {
    if (!E.unid) { E.unid = {}; E.tec = [{}, {}, {}, {}]; E.ciencia = E.ciencia || [0, 0, 0, 0]; E.manobra = "frontal"; E.forte = E.forte || {}; }
    return E;
  }
  const un = t => { estado(); return E.unid[t] || (E.unid[t] = { tanque: 0, artilha: 0, medica: 0, salto: 0 }); };
  const nivel = (t, u) => (u === "forte" ? (estado().forte[t] || 0) : un(t)[u]);
  const tem = (j, k) => !!E.tec?.[j]?.[k];

  /* território ligado ao maior bloco do próprio enxame? */
  function ligado(t) {
    const j = E.dono[t], vistos = new Set(), blocos = [];
    for (const s of terr(j)) {
      if (vistos.has(s)) continue;
      const bloco = [s]; vistos.add(s);
      for (let k = 0; k < bloco.length; k++) for (const v of viz[bloco[k]]) if (E.dono[v] === j && !vistos.has(v)) { vistos.add(v); bloco.push(v); }
      blocos.push(bloco);
    }
    const maior = blocos.sort((a, b) => b.length - a.length)[0];
    return !maior || maior.includes(t);
  }

  /* ---------- força do açúcar ---------- */
  let combate = null;  // {de, para, manobra}
  function fatores(t, j) {
    estado();
    const lista = [], ataca = combate && combate.de === t, alvo = combate ? combate.para : null;
    const p = (v, texto) => { if (v) lista.push([v, texto]); };
    p(4 * nivel(t, "tanque"), "besouros blindados");
    if (ataca) {
      const m = combate.manobra, b = bioma(alvo);
      if (m === "pinca") p(Math.min(9, 3 * viz[alvo].filter(v => v !== t && E.dono[v] === j && E.moscas[v] > 0).length), "manobra em pinça");
      if (m === "blitz") p(6, "blitz");
      if (m === "cautela") p(-3, "avanço cauteloso");
      if (m === "noturno") p(-8, "ataque noturno");
      if (tem(j, "mandib")) p(3, "mandíbulas reforçadas");
      if (b === "neve" && estacao() === 3) p(-5, "inverno na neve");
      if (b === "deserto" && estacao() === 1) p(-4, "calor do deserto");
    } else {
      p(3 * nivel(t, "forte"), "trincheiras");
      if (tem(j, "radar")) p(3, "radar");
      if (bioma(t) === "selva") p(3, "mata fechada");
      if (!viz[t].some(v => E.dono[v] === j)) p(-6, "cercado, sem vizinho amigo");
      if (combate && combate.manobra === "noturno") p(-8, "ataque noturno");
    }
    if (!tem(j, "logist") && !ligado(t)) p(-5, "sem linha de suprimento");
    if (window.Sociedade) p(3 * (ataca ? Sociedade.efeito(j, "veteranas") : (Sociedade.alto(j, "fe") ? 1 : 0)), ataca ? "voz das veteranas" : "guardiã da fé");
    return lista;
  }
  const bonusEpico = Epico.bonus;
  Epico.bonus = (t, j) => bonusEpico(t, j) + Math.max(-20, Math.min(20, fatores(t, j).reduce((s, f) => s + f[0], 0)));

  window.extraRenda = (anterior => j => {
    estado();
    let v = anterior?.(j) || 0;
    if (tem(j, "adubo")) v += Math.floor(operarias(j) / 2);
    if (estacao() === 2) v += 2;
    if (estacao() === 3) v -= 1;
    return v;
  })(window.extraRenda);

  /* ---------- manobra, artilharia e baixas ---------- */
  function escolherManobra(j, de, para) {
    if (gente(j)) return (j === 0 ? estado().manobra : E.manobraDe?.[j]) || "frontal";
    const apoio = viz[para].filter(v => v !== de && E.dono[v] === j).length;
    if (apoio >= 2) return "pinca";
    if (E.moscas[de] >= E.moscas[para] * 2) return "blitz";
    if (E.moscas[de] <= E.moscas[para]) return "cautela";
    return Math.random() < .15 ? "noturno" : "frontal";
  }
  let saltando = false;
  const lutarAntes = lutar;
  lutar = async (de, para) => {
    if (!de || !para || E.moscas[de] < 2 || E.dono[de] === E.dono[para]) return lutarAntes(de, para);
    estado();
    const j = E.dono[de], manobra = escolherManobra(j, de, para);
    combate = { de, para, manobra };
    if (nivel(de, "artilha") && E.moscas[para] > 1) {
      let k = 0; for (let n = 0; n < nivel(de, "artilha"); n++) if (Math.random() < .3 && E.moscas[para] > 1) { E.moscas[para]--; k++; }
      if (k) registrar(`🎯 Artilharia de ${MAPA[de].nome} derruba ${k} defensora(s) em ${MAPA[para].nome}.`);
      window.Visao?.artilharia?.();
    }
    const resumo = [[de, j, "ataque"], [para, E.dono[para], "defesa"]].map(([t, d, lado]) => {
      const f = fatores(t, d);
      return `${lado}: ${f.length ? f.map(([v, x]) => `${v > 0 ? "+" : ""}${v} Hz ${x}`).join(", ") : "sem modificadores"}`;
    }).join(" · ");
    registrar(`${MANOBRAS[manobra].icone} Manobra ${MANOBRAS[manobra].nome.toLowerCase()} em ${MAPA[para].nome}. ${resumo}.`);
    const ok = await lutarAntes(de, para);
    combate = null;
    return ok;
  };

  const batalhaAntes = Epico.batalha;
  Epico.batalha = b => {
    estado();
    const perdedor = b.atacanteVence ? b.para : b.de, dono = b.atacanteVence ? b.donoPara : b.donoDe;
    const m = combate?.manobra;
    if (!b.atacanteVence && m === "blitz" && E.moscas[b.de] > 1) { E.moscas[b.de]--; registrar("⚡ A blitz fracassada custa 1 mosca a mais."); }
    if (!b.atacanteVence && m === "cautela" && b.perda > 1) E.moscas[b.de] += b.perda - 1;
    let salvas = 0;
    for (let n = 0; n < nivel(perdedor, "medica"); n++) if (salvas < b.perda && Math.random() < .35) salvas++;
    if (salvas < b.perda && tem(dono, "medic") && Math.random() < .25) salvas++;
    if (salvas) { E.moscas[perdedor] += salvas; registrar(`⚕ Médicas salvam ${salvas} mosca(s) em ${MAPA[perdedor].nome}.`); }
    batalhaAntes(b);
    if (E.moscas[b.para] <= 0) { E.unid[b.para] = { tanque: 0, artilha: 0, medica: 0, salto: 0 }; E.forte[b.para] = 0; }  // conquista leva tudo abaixo
  };

  /* ---------- compras e pesquisa ---------- */
  function comprarUn(j, u, t) {
    const x = UN[u];
    if (!t || E.dono[t] !== j || E.radio[t] || E.acucar[j] < x.custo || nivel(t, u) >= x.max) return false;
    E.acucar[j] -= x.custo;
    if (u === "forte") E.forte[t] = (E.forte[t] || 0) + 1; else un(t)[u]++;
    return true;
  }
  function pesquisar(j, k) {
    estado();
    if (tem(j, k) || E.ciencia[j] < TEC[k].custo) return false;
    E.ciencia[j] -= TEC[k].custo; E.tec[j][k] = true;
    const texto = `🔬 ${JOG[j].nome} descobre ${TEC[k].nome}: ${TEC[k].texto}.`;
    registrar(texto); Epico.verso(texto, "gloria");
    return true;
  }
  const turnoAntes = inicioDeTurno;
  inicioDeTurno = j => {
    estado();
    turnoAntes(j);
    const meus = terr(j);
    if (!meus.length) return;
    if (j < 3) E.ciencia[j] += 1 + Math.floor(meus.length / 8) + (window.Sociedade?.alto(j, "ciencia") ? 2 : 0);
    if (window.Sociedade?.baixo(j, "ciencia")) E.ciencia[j] = Math.max(0, E.ciencia[j] - 1);
    if (E.fim === null && !gente(j)) equipar(j);
  };
  const reforcoAntes = window.extraReforcoSoc;
  window.extraReforcoSoc = j => (reforcoAntes?.(j) || 0) + (estacao() === 0 ? 1 : 0) + (tem(j, "logist") ? 2 : 0);

  /* o computador equipa a fronteira logo depois da colheita, antes de gastar o açúcar em moscas */
  function equipar(j) {
    const fronteira = proprias(j).filter(t => inimigos(t).length).sort((a, b) => ameaca(b) - ameaca(a)), feito = [];
    for (const t of fronteira.slice(0, 3)) {
      const u = sorteio(ameaca(t) > E.moscas[t] ? ["forte", "medica", "tanque"] : ["tanque", "artilha", "salto"]);
      if (E.acucar[j] >= UN[u].custo + 2 && Math.random() < .7 && comprarUn(j, u, t)) feito.push(`${UN[u].nome.toLowerCase()} em ${MAPA[t].nome}`);
    }
    const k = Object.keys(TEC).find(k => !tem(j, k) && E.ciencia[j] >= TEC[k].custo);
    if (k && j < 3) pesquisar(j, k);
    if (feito.length) pensar(j, `equipei a fronteira: ${feito.join(", ")}.`);
  }
  const computadorAntes = computador;
  computador = async j => {
    estado();
    const r = await computadorAntes(j);
    /* salto de paraquedistas: um ataque longe, se valer a pena */
    if (E.fim === null && (j !== 0 || E.auto)) {
      for (const de of proprias(j).filter(t => nivel(t, "salto") && E.moscas[t] >= 4)) {
        const para = alcance(de).filter(p => !viz[de].includes(p) && !window.aliados?.(j, E.dono[p]) && E.moscas[de] >= E.moscas[p] + 3).sort((a, b) => E.moscas[a] - E.moscas[b])[0];
        if (!para) continue;
        await saltar(de, para);
        break;
      }
    }
    return r;
  };
  async function saltar(de, para) {
    if (!nivel(de, "salto") || !alcance(de).includes(para) || E.moscas[de] < 2 || saltando) return false;
    saltando = true;
    un(de).salto--;
    registrar(`🪂 Paraquedistas saltam de ${MAPA[de].nome} sobre ${MAPA[para].nome}.`);
    window.Visao?.salto?.();
    try { return await lutar(de, para); } finally { saltando = false; }
  }

  const nukeAntes = lancarNuclear;
  lancarNuclear = async (de, para) => {
    estado();
    const j = E.dono[de], v = E.dono[para];
    if (apocalipse() && tem(v, "escudo") && E.nucleares[j] > 0 && v !== j && Math.random() < .5) {
      E.nucleares[j]--;
      registrar(`🛡 O escudo das ${JOG[v].nome} intercepta a bomba nuclear sobre ${MAPA[para].nome}!`);
      Epico.cartao("Interceptada", `O céu de ${MAPA[para].nome} se abre, e nada cai.`, "#7fd4ff");
      desenhar();
      return true;
    }
    return nukeAntes(de, para);
  };

  /* ---------- tela ---------- */
  const estilo = document.createElement("style");
  estilo.textContent = `.chips{display:flex;flex-wrap:wrap;gap:4px}.chips button{margin:0;padding:5px 8px;font-size:12px}
    #clima{font-size:12px;margin:4px 0}#tecs button{display:block;width:100%;text-align:left;margin:3px 0;font-size:12px;padding:5px 8px}`;
  document.head.append(estilo);
  const secao = document.createElement("section");
  secao.innerHTML = `<h2>🎖 Quartel-general</h2><div id="clima"></div>
    <div class="rotuloGrupo">Manobra do seu próximo ataque</div><div id="manobras" class="chips"></div>
    <div class="rotuloGrupo">Unidades no território escolhido</div><div id="unidades" class="chips"></div>
    <div class="rotuloGrupo">Pesquisa · ciência <b id="ciencia"></b></div><div id="tecs"></div>`;
  const dir = document.querySelector(".dir");
  dir.insertBefore(secao, dir.children[1]);

  const desenharAntes = desenhar;
  desenhar = () => {
    estado();
    desenharAntes();
    const est = ESTACOES[estacao()];
    $("clima").textContent = `${est.icone} ${est.nome}: ${est.texto}.` + (sel ? ` ${MAPA[sel].nome}: terreno de ${bioma(sel)}.` : "");
    for (const id of ["manobras", "unidades", "tecs"]) $(id).textContent = "";
    for (const [k, m] of Object.entries(MANOBRAS)) {
      botao(`${m.icone} ${m.nome}`, () => { E.manobra = k; desenhar(); }, false, "manobras");
      const b = $("manobras").lastChild; b.title = m.texto; if (E.manobra !== k) b.className = "sec";
    }
    const meu = sel && E.dono[sel] === 0 && !E.auto && !E.vez && E.fim === null;
    for (const [k, u] of Object.entries(UN)) {
      botao(`${u.icone} ${u.nome} ${meu ? nivel(sel, k) + "/" + u.max : ""} (${u.custo})`, () => { if (comprarUn(0, k, sel)) desenhar(); }, ocupado || !meu || E.acucar[0] < u.custo || (meu && nivel(sel, k) >= u.max), "unidades");
      $("unidades").lastChild.title = u.texto;
    }
    if (meu && nivel(sel, "salto") && alvo && alcance(sel).includes(alvo)) botao(`🪂 Saltar sobre ${MAPA[alvo].nome}`, async () => {
      const de = sel, para = alvo;
      ocupado = true; desenhar();
      const minha = partida; await saltar(de, para);
      if (minha === partida) { ocupado = false; desenhar(); }
    }, ocupado || E.moscas[sel] < 2, "unidades");
    $("ciencia").textContent = `🧪 ${E.ciencia[0]}`;
    for (const [k, t] of Object.entries(TEC)) {
      botao(`${tem(0, k) ? "✅" : "🔬"} ${t.nome}${tem(0, k) ? "" : ` (${t.custo})`}: ${t.texto}`, () => { if (pesquisar(0, k)) desenhar(); }, tem(0, k) || E.ciencia[0] < t.custo || E.auto || E.fim !== null, "tecs");
      $("tecs").lastChild.className = "sec";
    }
    for (const t in MAPA) {
      const marcas = Object.entries(UN).map(([k, u]) => nivel(t, k) ? u.icone : "").join("");
      if (marcas) fichas[t][3].textContent = marcas + fichas[t][3].textContent;
    }
  };

  window.Guerra = { bioma, estacao: () => ESTACOES[estacao()], nivel, unidades: t => ({ ...un(t), forte: estado().forte[t] || 0 }), MANOBRAS, UN, TEC, saltar, comprarUn, pesquisar };

  const guia = document.createElement("details");
  const linha = (o, f) => Object.values(o).map(f).join("");
  guia.innerHTML = "<summary><b>Guerra: manobras, unidades, terreno e tecnologia</b></summary>" +
    "<p><b>Manobras:</b> " + linha(MANOBRAS, m => `${m.icone} ${m.nome} (${m.texto}); `) + "</p>" +
    "<p><b>Unidades:</b> " + linha(UN, u => `${u.icone} ${u.nome}, ${u.custo} 🍬 (${u.texto}); `) + "</p>" +
    "<p><b>Terreno e clima:</b> a mata dá +3 Hz a quem defende; neve no inverno e deserto no verão atrapalham quem ataca. Território separado do resto do país fica sem suprimento (−5 Hz).</p>" +
    "<p><b>Ciência</b> entra a cada turno e compra descobertas permanentes.</p>";
  $("ajuda").append(guia);
  desenhar();
})();
