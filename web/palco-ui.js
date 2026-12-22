/* A moldura de telejornal sobre o palco 3D: cartões de papel, coluna de botões e gavetas.
   Nada do jogo antigo é recriado: os mesmos elementos só mudam de lugar na tela. */
"use strict";
(() => {
  const q = s => document.querySelector(s);
  document.head.insertAdjacentHTML("beforeend", `<link rel="stylesheet" href="tv.css">`);
  document.body.classList.add("tv");
  document.body.insertAdjacentHTML("afterbegin", `<div id="tv">
    <canvas id="tvCena" aria-label="O planeta em 3D: clique num território para jogar"></canvas>
    <div id="tvFichas"></div><div id="tvPaises"></div>
    <div id="tvZoom"><button id="tvMais" aria-label="aproximar">+</button><button id="tvMenos" aria-label="afastar">−</button></div>
    <div id="tvTitulo" class="cartao"><b>TV ENXAME</b><span id="tvData"></span><small id="tvEstado"></small></div>
    <nav id="tvColuna" aria-label="menu"></nav>
    <div id="tvDecide" class="cartao"><h3>COMO AS MOSCAS ESTÃO DECIDINDO</h3><div id="tvPergunta"></div>
      <canvas id="tvCerebro" width="300" height="140" aria-label="neurônios do cérebro da mosca, nas posições reais"></canvas>
      <small>Cada ponto é um neurônio real, na posição dele no cérebro.</small></div>
    <div id="tvCidadeBarra" hidden><b id="tvCidadeNome"></b><button id="tvOlhos">👁 Olhos de mosca</button><button id="tvVerAtaque">⚔ Ver um ataque</button></div>
    
    <button id="tvAtacar" hidden>⚔ ATACAR</button>
    <div id="tvBaixo" class="cartao"></div>
    <div id="tvAncora" aria-hidden="true"></div></div>
    <button id="tvFechar" hidden>✖ Fechar painel</button>`);
  $("tvBaixo").append($("jornalTira"), $("narra"));
  $("tvBaixo").insertAdjacentHTML("beforeend", `<div id="tvLetreiro"></div>`);
  if ($("vivo")) $("tvDecide").append($("vivo"));

  // o cartão das decisões pode ser minimizado, e isso fica lembrado
  const titulo = document.querySelector("#tvDecide h3");
  titulo.innerHTML = `<span>COMO AS MOSCAS ESTÃO DECIDINDO</span><button id="tvDecideMin"></button>`;
  const recolher = sim => { $("tvDecide").classList.toggle("min", sim); $("tvDecideMin").textContent = sim ? "▢" : "–"; $("tvDecideMin").title = sim ? "abrir" : "minimizar"; };
  recolher(localStorage.getItem("tvDecideMin") === "1");
  $("tvDecideMin").onclick = () => {
    const sim = !$("tvDecide").classList.contains("min"); localStorage.setItem("tvDecideMin", sim ? "1" : "0"); recolher(sim);
  };
  // tela limpa: tudo o que não é planeta, barra ou manchete mora na gaveta do Menu
  const cab = q("header");
  document.body.insertAdjacentHTML("beforeend", `<aside id="tvMenu" aria-label="menu"><canvas id="tvJanelaImg" width="260" height="150" hidden></canvas></aside>`);
  const menu = $("tvMenu");
  menu.prepend($("tvColuna"));
  menu.append(q("header .menu"), $("tvJanelaImg"), $("tvDecide"), $("tvAncora"), $("tvLetreiro"), $("cerebro"));
  $("tvAncora").insertAdjacentHTML("beforeend", `<canvas id="tvAncoraImg" width="200" height="170"></canvas>`);
  cab.prepend($("tvTitulo"));
  cab.append($("tvZoom"));
  cab.insertAdjacentHTML("beforeend", `<button id="tvAbreMenu">☰ Menu</button>`);
  const abrirMenu = sim => { document.body.classList.toggle("menu", sim); localStorage.setItem("tvMenu", sim ? "1" : "0"); $("tvAbreMenu").setAttribute("aria-expanded", sim); dispatchEvent(new Event("resize")); };
  abrirMenu(localStorage.getItem("tvMenu") === "1");
  $("tvAbreMenu").onclick = () => abrirMenu(!document.body.classList.contains("menu"));
  $("tvJanelaImg").onclick = () => window.TVPalco?.ver(true);

  const gavetas = ["turno", "estudio", "cronica", "decide"];
  let aberta = null;
  function gaveta(nome) {
    aberta = nome;
    for (const g of gavetas) document.body.classList.toggle("g-" + g, g === nome);
    $("tvFechar").hidden = !nome;
    if (nome !== null) { $("config").hidden = true; $("ajuda").hidden = true; }
    dispatchEvent(new Event("resize"));
  }
  const alternar = nome => gaveta(aberta === nome ? null : nome);
  const coluna = $("tvColuna");
  const botao = (id, texto, acao) => { const b = document.createElement("button"); b.id = id; b.textContent = texto; b.onclick = acao; coluna.append(b); return b; };
  const estudio = aba_ => () => {
    if (aberta === "estudio" && $(aba_).classList.contains("ativa")) return gaveta(null);
    gaveta("estudio"); $(aba_).click();
  };
  botao("tvTurno", "Meu turno e país", () => alternar("turno"));
  botao("tvBatalha", "Mapa e batalhas", estudio("abaMapa"));
  botao("tvCerebros", "Todos os cérebros", () => window.open("cerebros.html", "_blank"));
  botao("tvCidade", "Ver a cidade", () => { gaveta(null); window.TVPalco?.alternarCidade(); });
  // as abas do jogo (cérebro 3D, globo, visão da mosca...) viram botões da coluna, seja quem for que as criou
  const rotulos = { abaArena: "Cérebro em 3D", abaGlobo: "Globo", abaVisao: "Visão da mosca" };
  for (const a of [...q(".esq nav").children]) {
    if (["abaMapa", "abaCidade", "abaAprender", "abaLab"].includes(a.id)) continue;
    a.id ? botao("tv_" + a.id, rotulos[a.id] || a.textContent, estudio(a.id)) : botao("", a.textContent, () => { a.click(); });
  }
  botao("tvCronica", "Crônica e diário", () => alternar("cronica"));
  botao("tvAprender", "Aprender", () => $("abaAprender")?.click());
  botao("tvLab", "Laboratório", () => $("abaLab")?.click());
  botao("tvConfig", "Configurações", () => { const h = $("config").hidden; gaveta(null); $("ajuda").hidden = true; $("config").hidden = !h; $("tvFechar").hidden = !h; });
  botao("tvComo", "Como jogar", () => { const h = $("ajuda").hidden; gaveta(null); $("config").hidden = true; $("ajuda").hidden = !h; $("tvFechar").hidden = !h; });
  botao("tvVerDecide", "Decisões", () => alternar("decide"));
  coluna.insertAdjacentHTML("beforeend", `<div id="tvExtra"></div><div id="tvEnxames"></div>`);
  $("tvFechar").onclick = () => { $("config").hidden = true; $("ajuda").hidden = true; gaveta(null); };
  addEventListener("keydown", e => { if (e.key === "Escape") $("tvFechar").click(); });
  // os botões antigos do topo continuam valendo: aqui só aparece o "fechar" junto
  for (const id of ["btnConfig", "btnAjuda"]) $(id).addEventListener("click", () => { gaveta(null); setTimeout(() => $("tvFechar").hidden = $("config").hidden && $("ajuda").hidden); });

  const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  let antes = "";
  setInterval(() => {
    if (typeof E === "undefined" || !E) return;
    $("tvData").textContent = `${MESES[(E.turno - 1) % 12]}/ano ${1 + Math.floor((E.turno - 1) / 12)} · turno ${E.turno}`;
    $("tvEstado").textContent = $("cerebro").textContent;
    const voto = $("votos")?.firstElementChild, dec = $("decisoes").firstElementChild;
    const texto = [voto, dec].map(e => e?.innerText || "").join("\u0001");
    if (texto !== antes) {
      antes = texto;
      $("tvPergunta").textContent = "";
      for (const e of [voto, dec]) if (e) $("tvPergunta").append(e.cloneNode(true));
      if (!voto && !dec) $("tvPergunta").textContent = "Ainda não houve decisão. Comece a guerra.";
    }
    const manchete = $("jornalTira").querySelector("span").textContent;
    $("tvLetreiro").textContent = [...$("diario").children].map(d => d.textContent).filter(t => t !== manchete).slice(0, 2).join("   •   ");
    const lista = $("tvEnxames");
    JOG.forEach((j, i) => {
      let b = lista.children[i];
      if (!b) { b = document.createElement("button"); b.onclick = () => alternar("turno"); lista.append(b); }
      const meus = terr(i);
      b.hidden = !meus.length;
      b.style.borderLeftColor = j.cor;
      b.textContent = `${j.nome}  ${meus.reduce((s, t) => s + E.moscas[t], 0)}`;
    });
  }, 400);

  // o cérebro em miniatura: as posições reais dos neurônios, girando devagar
  fetch("neuronios.bin").then(r => r.arrayBuffer()).then(b => {
    const N = b.byteLength / 7, pos = new Int16Array(b, 0, N * 3), g = $("tvCerebro").getContext("2d");
    let a = 0;
    setInterval(() => {
      if (document.hidden || !$("tvCerebro").offsetParent) return;
      a += .05;
      const c = Math.cos(Math.sin(a) * .5), s = Math.sin(Math.sin(a) * .5);
      g.fillStyle = "#12141c"; g.fillRect(0, 0, 300, 140); g.fillStyle = "rgba(110,170,240,.5)";
      for (let i = 0; i < N; i += 23) {
        const x = pos[i * 3] / 32767, y = pos[i * 3 + 1] / 32767, z = pos[i * 3 + 2] / 32767;
        g.fillRect(150 + (x * c + z * s) * 140, 70 + y * 140, 1.2, 1.2);
      }
    }, 120);
  }).catch(() => $("tvCerebro").remove());
  window.TVUI = { gaveta };
})();
