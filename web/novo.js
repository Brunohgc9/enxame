/* As novidades por cima do jogo de guerra: cidade em 3D, jornal, guerra fria, mutações e o modo Aprender.
   Nada do jogo antigo foi tirado. Tudo aqui é regra do jogo; o cérebro continua decidindo as batalhas. */
(() => {
  document.head.insertAdjacentHTML("beforeend", `<style>
    #jornalTira{display:flex;align-items:baseline;gap:10px;background:#f2ecdd;color:#1e1a15;border-left:8px solid #b3261e;border-radius:4px;padding:8px 14px;margin:0 0 8px}
    #jornalTira b{font:700 11px system-ui;letter-spacing:.08em;color:#b3261e}
    #jornalTira span{font:700 18px/1.3 Georgia,serif;flex:1}
    #jornalTira button{background:none;border:0;cursor:pointer;font-size:16px}
    #cidadeJanela{position:fixed;inset:4vh 3vw;z-index:60;border:3px solid #f2ecdd;border-radius:8px;box-shadow:0 0 0 100vmax rgba(5,10,16,.7);background:#1b2233}
    #cidadeJanela iframe{width:100%;height:100%;border:0;border-radius:6px}
    #friaBotoes{display:flex;flex-wrap:wrap;gap:6px}
    #friaTexto{margin:8px 0 0;font-size:13px;opacity:.85}
  </style>`);
  const eu = 0;

  /* ---------- cidade em 3D, só quando você pede ---------- */
  const abas = document.querySelector("#abaMapa").parentElement;
  abas.insertAdjacentHTML("beforeend", `<button id="abaCidade">🏙 Ver cidade em 3D</button><button id="abaAprender">🎓 Aprender</button><button id="abaLab">🔬 Laboratório</button>`);
  $("abaLab").onclick = () => open("laboratorio.html" + location.search, "_blank");
  $("abaAprender").onclick = () => open("aprender.html", "_blank");
  let janela = null, quadro = null, mostrando = null;
  const meuInicio = () => (E && (sel || terr(eu)[0])) || Object.keys(MAPA)[0];
  function dados(t) {
    const j = E.dono[t] ?? 0;
    return { tipo: "cidade", nome: `${MAPA[t].nome} · ${JOG[j].nome}`, indice: Object.keys(MAPA).indexOf(t),
      guerra: inimigos(t).length > 0,
      pais: { cor: JOG[j].cor, estilo: ["torres", "casas", "fabricas", "mista"][j % 4], moscas: 120 + E.moscas[t] * 45,
        ruina: E.radio[t] ? .85 : Math.max(0, .45 - E.humor[t]), radioativo: E.radio[t] || 0 } };
  }
  const mandar = m => quadro?.contentWindow.postMessage(m, location.origin);
  function abrir(t) {
    mostrando = t;
    if (janela) return mandar(dados(t));
    janela = document.createElement("div"); janela.id = "cidadeJanela";
    quadro = document.createElement("iframe"); quadro.src = "tresd/cidade3d.html"; quadro.title = "Cidade em 3D";
    janela.append(quadro); document.body.append(janela);
  }
  const fechar = () => { janela?.remove(); janela = quadro = mostrando = null; };
  $("abaCidade").onclick = () => { if (E) abrir(meuInicio()); };
  addEventListener("message", e => {
    if (e.origin !== location.origin) return;
    if (e.data.tipo === "pronta" && mostrando) mandar(dados(mostrando));
    if (e.data.tipo === "fechar") fechar();
  });
  addEventListener("keydown", e => { if (e.key === "Escape") fechar(); });
  // se a cidade está aberta, ela acompanha a guerra: ataques e bombas aparecem onde caem
  function levar(t, cena, outra) {
    if (!janela) return;
    abrir(t); mandar({ tipo: "cena", cena, outra });
  }
  const lutarAntes = lutar;
  lutar = (de, para) => { levar(para, "batalha", JOG[E.dono[de]].cor); return lutarAntes(de, para); };
  const nuclearAntes = lancarNuclear;
  lancarNuclear = (de, para) => { levar(para, "bomba", JOG[E.dono[de]].cor); return nuclearAntes(de, para); };

  /* ---------- jornal ---------- */
  document.querySelector(".esq").insertAdjacentHTML("afterbegin",
    `<div id="jornalTira"><b>ÚLTIMA HORA</b><span>A transmissão vai começar.</span><button id="narrar" aria-pressed="false" title="Narrar as manchetes">🔇</button></div>`);
  let narrando = false;
  $("narrar").onclick = () => {
    narrando = !narrando;
    $("narrar").textContent = narrando ? "🔊" : "🔇";
    $("narrar").setAttribute("aria-pressed", narrando);
    if (!narrando) speechSynthesis?.cancel();
  };
  const registrarAntes = registrar;
  registrar = texto => {
    registrarAntes(texto);
    const limpo = String(texto);
    $("jornalTira").querySelector("span").textContent = limpo;
    if (narrando && window.speechSynthesis && !speechSynthesis.speaking) {
      const u = new SpeechSynthesisUtterance(limpo.replace(/\p{Extended_Pictographic}/gu, "").slice(0, 160));
      u.lang = "pt-BR"; u.pitch = 1.7;
      speechSynthesis.speak(u);
    }
  };

  /* ---------- guerra fria, boatos, ameaças e mutações ---------- */
  document.querySelector("aside.dir").insertAdjacentHTML("beforeend",
    `<section><h2>🕵 Guerra fria</h2><div id="friaBotoes"></div><p id="friaTexto">Escolha um território inimigo no mapa e use suas espiãs.</p></section>`);
  const dizer = t => { $("friaTexto").textContent = t; };
  const alvoInimigo = () => [alvo, sel].find(t => t && E.dono[t] !== eu);
  function agir(custo, f) {
    const t = E && alvoInimigo();
    if (!t) return dizer("Primeiro clique num território inimigo no mapa.");
    if (E.fim || E.acucar[eu] < custo) return dizer(`Precisa de ${custo} de açúcar.`);
    E.acucar[eu] -= custo;
    f(t, E.dono[t]);
    desenhar();
  }
  const acoes = [
    ["Espionar (3 🍬)", 3, (t, j) => dizer(`${MAPA[t].nome}: ${E.moscas[t]} moscas, humor ${Math.round(E.humor[t] * 100)}%. ${JOG[j].nome} tem ${E.bombas[j]} bombas e ${E.nucleares[j]} nuclear(es).`)],
    ["Sabotar arsenal (6 🍬)", 6, (t, j, quem = eu) => {
      const estoque = E.nucleares[j] > 0 ? "nucleares" : E.bombas[j] > 0 ? "bombas" : null;
      if (estoque && Math.random() < .5) { E[estoque][j]--; dizer("Sabotagem feita."); registrar(`🕵 Explosão misteriosa num depósito de ${JOG[j].nome}.`); }
      else { mudarHumor(t, .08); dizer("Sua agente foi presa."); registrar(`🕵 ${JOG[j].nome} prende uma espiã de ${JOG[quem].nome} em ${MAPA[t].nome}.`); }
    }],
    ["Espalhar boato (4 🍬)", 4, t => { mudarHumor(t, -.14); dizer("O boato pegou."); registrar(`📻 Sem confirmação: correntes em ${MAPA[t].nome} dizem que o governo esconde comida.`); }],
  ];
  window.Fria = { acoes, agir(j, i, t) {
    const [, custo, f] = acoes[i];
    if (!t || E.dono[t] === j || E.fim !== null || E.acucar[j] < custo) return false;
    E.acucar[j] -= custo;
    const antes = $("friaTexto").textContent;
    f(t, E.dono[t], j);
    $("friaTexto").textContent = antes;  // o relatório da espiã do amigo não aparece na sua tela
    registrar(`🕵 ${JOG[j].nome} usa as espiãs.`);
    desenhar();
    return true;
  } };
  for (const [texto, custo, f] of acoes) {
    const b = document.createElement("button");
    b.textContent = texto; b.className = "sec"; b.onclick = () => agir(custo, f);
    $("friaBotoes").append(b);
  }

  // mutação: muda o açúcar que as moscas daquele enxame sentem (vale no cérebro, em Hz)
  const paladar = j => E?.mutacao?.[j] || 0;
  const bonusAntes = Epico.bonus;
  Epico.bonus = (t, j) => bonusAntes(t, j) + paladar(j);
  const turnoAntes = inicioDeTurno;
  inicioDeTurno = j => {
    turnoAntes(j);
    if (!E || E.fim || !terr(j).length) return;
    const t = sorteio(terr(j));
    if (Math.random() < .05) {
      const d = Math.random() < .5 ? -3 : 3;
      E.mutacao = E.mutacao || [0, 0, 0, 0];
      E.mutacao[j] = Math.max(-6, Math.min(6, E.mutacao[j] + d));
      registrar(`🧬 Mutação entre os ${JOG[j].nome}: nascem larvas ${d > 0 ? "mais gulosas" : "mais enjoadas"} (${E.mutacao[j] > 0 ? "+" : ""}${E.mutacao[j]} Hz de açúcar).`);
    }
    const rivais = [0, 1, 2, 3].filter(k => k !== j && terr(k).length);
    if (!rivais.length) return;
    const r = sorteio(rivais), alvoR = sorteio(terr(r));
    if (!gente(j) && Math.random() < .08) { mudarHumor(alvoR, -.08); registrar(`📻 Boato dos ${JOG[j].nome} derruba o ânimo em ${MAPA[alvoR].nome}.`); }
    else if (!gente(j) && E.nucleares[j] > 0 && Math.random() < .25) {
      for (const k of rivais) for (const x of terr(k)) mudarHumor(x, -.02);
      registrar(`⚠ Ameaça nuclear: os ${JOG[j].nome} exibem uma bomba e o mundo prende a respiração.`);
    } else if (E.moscas[t] >= 10 && Math.random() < .08) registrar(`⚠ Guerra iminente: tropas dos ${JOG[j].nome} se concentram em ${MAPA[t].nome}.`);
  };
})();
