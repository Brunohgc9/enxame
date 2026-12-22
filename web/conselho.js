/* O Conselho das Moscas: decisões de governo votadas pelo cérebro, e genes que passam de geração em
   geração. A regra do jogo só põe a dose de açúcar em cada opção; quem escolhe é a contagem de
   disparos do neurônio da tromba de três moscas "sim" contra três "não". */
window.Conselho = (() => {
  const secao = document.createElement("section");
  secao.innerHTML = `<h2>🧠 Conselho das moscas</h2><div id="votos"></div>
    <details><summary>Oráculo: faça o cérebro escolher</summary>
      <p style="font-size:12px;margin:4px 0">Escreva duas opções e a dose de açúcar de cada uma. A mosca não lê o texto: ela só prova o açúcar. Mude as doses e veja o resultado mudar.</p>
      <div class="opcao"><input id="opA" value="Praia" maxlength="30"><input id="hzA" type="range" min="40" max="80" value="65"><output></output></div>
      <div class="opcao"><input id="opB" value="Montanha" maxlength="30"><input id="hzB" type="range" min="40" max="80" value="65"><output></output></div>
      <button id="perguntar" class="sec">Perguntar às moscas</button><div id="resposta" style="font-weight:700"></div>
    </details>
    <h2 style="margin-top:10px">🧬 Linhagens</h2><div id="linhagens" style="font-size:12px"></div>`;
  document.head.insertAdjacentHTML("beforeend", `<style>
    #votos{max-height:190px;overflow:auto;font-size:12px}
    .voto{margin:0 0 6px} .voto .barra{display:flex;height:6px;border-radius:3px;overflow:hidden;background:#0b1721;margin-top:2px}
    .voto .barra i{background:#e0a020} .voto .barra u{background:#2f7fb8}
    .opcao{display:flex;gap:5px;align-items:center;margin:3px 0} .opcao input[type=text],.opcao input:not([type]){width:90px} .opcao input[type=range]{flex:1;min-width:0}
  </style>`);
  const dir = document.querySelector(".dir");
  dir.insertBefore(secao, dir.children[1] || null);

  let fila = Promise.resolve();  // uma pergunta por vez, para não disputar os cérebros
  function perguntarCerebro(hzSim, hzNao) {
    const pedido = () => pedir("/moscas", { a: 3, d: 3, ba: Math.round(hzSim - 60), bd: Math.round(hzNao - 60), ca: null, cd: null });
    const r = fila.then(pedido);
    fila = r.catch(() => null);
    return r;
  }

  function mostrar(cor, quem, pergunta, sim, nao, escolha) {
    const d = document.createElement("div"); d.className = "voto";
    const t = document.createElement("div"), b = document.createElement("b");
    b.textContent = quem + ": "; b.style.color = cor;
    t.append(b, `${pergunta} ${escolha} (${sim} × ${nao})`);
    const barra = document.createElement("div"); barra.className = "barra";
    const total = Math.max(1, sim + nao);
    barra.innerHTML = `<i style="width:${100 * sim / total}%"></i><u style="width:${100 * nao / total}%"></u>`;
    d.append(t, barra);
    $("votos").prepend(d);
    while ($("votos").children.length > 12) $("votos").lastChild.remove();
  }

  async function decidir(j, pergunta, inclinacao) {
    const r = await perguntarCerebro(inclinacao ? 72 : 62, inclinacao ? 62 : 72);
    if (!r) return !!inclinacao;
    const sim = r.a > r.d;
    mostrar(JOG[j].cor, JOG[j].nome, pergunta, r.a, r.d, sim ? "SIM" : "NÃO");
    return sim;
  }

  /* ---------- o governo de cada turno ---------- */
  const media = j => { const l = terr(j); return l.reduce((s, t) => s + E.humor[t], 0) / (l.length || 1); };
  const fraco = j => terr(j).slice().sort((a, b) => E.moscas[a] - E.moscas[b])[0];
  const pagar = (j, n) => { if (E.acucar[j] < n) return false; E.acucar[j] -= n; return true; };
  const PERGUNTAS = [
    ["Fazer um festival?", j => media(j) < .55, j => { if (!pagar(j, 4)) return "sem açúcar para a festa"; terr(j).forEach(t => mudarHumor(t, .07)); return "a festa melhora o humor"; }],
    ["Convocar as larvas crescidas?", j => terr(j).some(t => E.moscas[t] < 4), j => { const t = fraco(j); E.moscas[t] += 3; mudarHumor(t, -.08); return `+3 soldadas em ${MAPA[t].nome}, com reclamação`; }],
    ["Racionar a comida?", j => E.acucar[j] < 8, j => { E.acucar[j] += 6; terr(j).forEach(t => mudarHumor(t, -.04)); return "+6 de açúcar, humor cai"; }],
    ["Abrir as fronteiras a refugiadas?", j => media(j) > .55, j => { const t = fraco(j); E.moscas[t] += 2; E.acucar[j] = Math.max(0, E.acucar[j] - 2); return `2 refugiadas chegam a ${MAPA[t].nome}`; }],
    ["Treinar as sentinelas?", j => terr(j).length > 8, j => { if (!pagar(j, 5)) return "sem açúcar para o treino"; const t = fraco(j); E.forte = E.forte || {}; E.forte[t] = (E.forte[t] || 0) + 1; return `defesa reforçada em ${MAPA[t].nome}`; }],
    ["Investir nas larvas sábias?", j => E.acucar[j] > 14, j => { if (!pagar(j, 6)) return "sem açúcar para a pesquisa"; E.ciencia = E.ciencia || [0, 0, 0, 0]; E.ciencia[j] += 4; return "+4 de ciência"; }],
  ];
  async function governar(j) {
    const jogo = E, [pergunta, inclinacao, efeito] = sorteio(PERGUNTAS);
    const sim = await decidir(j, pergunta, inclinacao(j));
    if (E !== jogo || !terr(j).length) return;
    pensar(j, `${pergunta} O cérebro disse ${sim ? "SIM: " + efeito(j) : "NÃO"}.`, "cerebro");
    if (sim) registrar(`🏛 ${JOG[j].nome}: ${pergunta.replace("?", "")} aprovado pelo conselho das moscas.`);
    desenhar();
  }

  /* ---------- genes: herdados, e mudam o cérebro de verdade ---------- */
  const NOVOS = () => [0, 1, 2, 3].map(() => ({ sinapse: 1000, limiar: 0, geracao: 1, terras: 0 }));
  const genes = () => E.genes || (E.genes = NOVOS());
  const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
  function novaGeracao() {
    for (const j of [0, 1, 2, 3]) {
      const g = genes()[j], n = terr(j).length;
      if (!n) continue;
      // seleção: quem cresceu mantém os genes; quem encolheu arrisca uma mutação
      if (n <= g.terras) {
        g.sinapse = limitar(g.sinapse + Math.round(Math.random() * 30 - 15), 960, 1040);
        g.limiar = limitar(g.limiar + Math.round(Math.random() * 30 - 15), -40, 40);
      }
      g.geracao++; g.terras = n;
    }
    registrar(`🧬 Ano ${1 + Math.floor((E.turno - 1) / 12)}: uma nova geração sai das larvas em todos os enxames.`);
  }
  function linhagens() {
    const c = $("linhagens"); c.textContent = "";
    for (const j of [0, 1, 2]) {
      if (!E || !terr(j).length) continue;
      const g = genes()[j], d = document.createElement("div"), b = document.createElement("b");
      b.textContent = JOG[j].nome; b.style.color = JOG[j].cor;
      d.append(b, `: ${g.geracao}ª geração · sinapses ${(g.sinapse / 10).toFixed(1)}% · limiar ${g.limiar >= 0 ? "+" : ""}${(g.limiar / 100).toFixed(2)} mV`);
      c.append(d);
    }
  }
  const pedirAntes = pedirVivo;
  pedirVivo = (rota, corpo, rotulos) => {
    for (const [c, x] of [["ca", "xa"], ["cd", "xd"]]) {
      const g = corpo[c] != null && E?.genes?.[corpo[c]];
      if (g && (g.sinapse !== 1000 || g.limiar !== 0)) corpo[x] = [g.sinapse, g.limiar];
    }
    return pedirAntes(rota, corpo, rotulos);
  };

  const turnoAntes = inicioDeTurno;
  inicioDeTurno = j => {
    turnoAntes(j);
    if (!E || E.fim !== null || j === 3 || !terr(j).length) return;
    if (j === 0 && E.turno > 1 && E.turno % 12 === 1) novaGeracao();
    if (j !== 0 || E.auto) governar(j);
  };
  const desenharAntes = desenhar;
  desenhar = () => { desenharAntes(); linhagens(); };

  secao.querySelectorAll(".opcao").forEach(o => {
    const r = o.querySelector("input[type=range]"), s = o.querySelector("output");
    r.oninput = () => { s.textContent = r.value + " Hz"; }; r.oninput();
  });
  $("perguntar").onclick = async () => {
    const a = $("opA").value || "A", b = $("opB").value || "B";
    $("resposta").textContent = "As moscas estão provando…";
    const r = await perguntarCerebro(+$("hzA").value, +$("hzB").value);
    if (!r) return ($("resposta").textContent = "O cérebro não respondeu.");
    const txt = r.a === r.d ? "Empate" : r.a > r.d ? a : b;
    $("resposta").textContent = `${txt} (${a}: ${r.a} esticadas · ${b}: ${r.d})`;
    mostrar("#9fd0ff", "Oráculo", `${a} ou ${b}?`, r.a, r.d, txt);
  };
  return { decidir, genes, perguntarCerebro };
})();
