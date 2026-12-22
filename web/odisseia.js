/* A Odisseia: deuses e monstros, Cavalo de Troia, narrador em voz, gráfico da guerra,
   guerra salva e créditos finais. Tudo aqui é regra e enfeite do jogo; o cérebro segue
   decidindo só o resultado das batalhas. */
(() => {
  const TROIA = 14, CHAVE = "enxameSalvo";
  let hist = [], conta, troiaUsado = 0;
  const zerar = () => { hist = []; conta = { batalhas: 0, mortas: [0, 0, 0, 0], maior: null, deuses: 0, troias: 0 }; troiaUsado = 0; };

  /* ---------- tela ---------- */
  const estilo = document.createElement("style");
  estilo.textContent = `
    #grafico{width:100%;height:180px;background:#0f1b24;border-radius:6px;margin-top:8px}
    #creditos{position:fixed;inset:0;z-index:40;background:#000;overflow:hidden;text-align:center;font:18px/1.9 Georgia,serif;color:#eef2ea}
    #creditos .rolo{position:absolute;left:0;right:0;padding:0 24px;animation:sobe 45s linear forwards}
    #creditos h3{color:#e8c468;font-size:30px;letter-spacing:4px;margin:40px 0 8px}
    #creditos button{position:fixed;right:16px;top:16px}
    @keyframes sobe{from{top:100%}to{top:-260%}}`;
  document.head.append(estilo);

  const marca = (id, texto, onde) => {
    const l = document.createElement("label");
    const c = document.createElement("input");
    c.type = "checkbox"; c.id = id; c.checked = true;
    l.append(c, " " + texto); onde.append(l);
    return c;
  };
  const grupoSom = $("som").closest(".grupo");
  marca("narrador", "narrador em voz", grupoSom);
  marca("deuses", "deuses e monstros (eventos)", grupoSom);

  const painel = document.createElement("details");
  painel.open = true;
  painel.innerHTML = "<summary>📈 O rumo da guerra</summary><canvas id='grafico'></canvas><button id='btnCreditos' class='sec'>🎬 Ver os créditos</button>";
  document.querySelector(".baixo").prepend(painel);

  /* ---------- narrador ---------- */
  new MutationObserver(() => {
    const c = $("cartao");
    if (!c.classList.contains("ativo") || !$("narrador").checked || !$("som").checked || !window.speechSynthesis) return;
    const fala = new SpeechSynthesisUtterance(`${c.querySelector("b").textContent}. ${c.querySelector("span").textContent}`);
    fala.lang = "pt-BR"; fala.rate = .92; fala.pitch = .7;
    speechSynthesis.cancel(); speechSynthesis.speak(fala);
  }).observe($("cartao"), { attributes: true, attributeFilter: ["class"] });

  /* ---------- deuses e monstros ---------- */
  const vivos = () => [0, 1, 2, 3].filter(k => terr(k).length);
  const todos = () => Object.keys(MAPA);
  const tirar = (t, n) => { const m = Math.max(0, Math.min(n, E.moscas[t] - 1)); E.moscas[t] -= m; return m; };
  const EVENTOS = {
    ciclope() {
      const t = todos().sort((a, b) => E.moscas[b] - E.moscas[a])[0];
      const m = tirar(t, Math.ceil(E.moscas[t] / 3));
      return ["O Ciclope desperta", `O gigante de um olho só desce o mata-moscas sobre ${MAPA[t].nome}: ${m} moscas esmagadas.`, "#ff9d5c"];
    },
    sereias() {
      const t = sorteio(todos());
      mudarHumor(t, -.35);
      return ["O canto das Sereias", `Em ${MAPA[t].nome}, as moscas esquecem a guerra e choram de saudade. O humor desaba.`, "#7fd8e8"];
    },
    circe() {
      const t = sorteio(todos().filter(x => E.moscas[x] > 2));
      if (!t) return null;
      const m = tirar(t, 2); E.oper[t] += m;
      return ["O feitiço de Circe", `Em ${MAPA[t].nome}, ${m} soldadas acordam operárias e voltam a colher açúcar.`, "#c79bf2"];
    },
    posidon() {
      const alvos = todos().sort(() => Math.random() - .5).slice(0, 5);
      let m = 0;
      alvos.forEach(t => { m += tirar(t, 1); if (E.caca[t] > 0) E.caca[t]--; });
      return ["A fúria de Posêidon", `A tempestade varre ${alvos.map(t => MAPA[t].nome).join(", ")}: ${m} moscas levadas pelo mar.`, "#6fa8ff"];
    },
    nectar() {
      const k = vivos().sort((a, b) => terr(a).length - terr(b).length)[0];
      E.acucar[k] += 14; terr(k).forEach(t => mudarHumor(t, .2));
      return ["Néctar dos deuses", `O Olimpo se compadece do mais fraco: ${JOG[k].nome} recebe 14 de açúcar e recobra a coragem.`, "#ffd21a"];
    },
    aracne() {
      const t = sorteio(todos().filter(x => E.moscas[x] > 1));
      if (!t) return null;
      const m = tirar(t, 3);
      return ["A teia de Aracne", `Uma aranha arma a sua teia em ${MAPA[t].nome}. ${m} moscas não saem dela.`, "#c9ced6"];
    },
    eolo() {
      const nuvens = todos().filter(t => E.gas[t] > 0);
      if (!nuvens.length) return null;
      nuvens.forEach(t => { E.gas[t] = 0; });
      return ["Os ventos de Éolo", "Um vento divino leva todas as nuvens de gás para o fim do mundo.", "#bfe9c9"];
    },
  };

  function evento(nome) {
    const r = EVENTOS[nome]();
    if (!r) return false;
    const [titulo, texto, cor] = r;
    conta.deuses++;
    Epico.cartao(titulo, texto, cor, true);
    Epico.verso(`${titulo}. ${texto}`, "canto");
    registrar(`⚡ ${titulo}: ${texto}`);
    desenhar();
    return true;
  }

  /* ---------- Cavalo de Troia ---------- */
  const podeTroia = (j, de, para) => de && para && E.dono[de] === j && E.dono[para] !== j &&
    viz[de].includes(para) && E.moscas[para] >= 3 && E.acucar[j] >= TROIA;

  function troia(j, de, para) {
    if (!podeTroia(j, de, para)) return false;
    E.acucar[j] -= TROIA; conta.troias++;
    const m = tirar(para, Math.floor(E.moscas[para] / 2));
    mudarHumor(para, -.3);
    const texto = `Um favo oco é deixado às portas de ${MAPA[para].nome}. À noite, as ${JOG[j].nome} saem de dentro: ${m} defensoras caem.`;
    Epico.cartao("O Cavalo de Troia", texto, JOG[j].cor, true);
    Epico.verso(texto, "luto");
    registrar(`🐴 ${texto}`);
    desenhar();
    return true;
  }

  window.Troia = { custo: TROIA, pode: podeTroia, usar: troia };
  const computadorAntes = computador;
  computador = async j => {
    if (E.fim === null && E.acucar[j] >= TROIA && Math.random() < .35) {
      const par = terr(j).flatMap(de => viz[de].filter(p => E.dono[p] !== j && !window.aliados?.(j, E.dono[p])).map(p => [de, p]))
        .filter(([, p]) => E.moscas[p] >= 8).sort((a, b) => E.moscas[b[1]] - E.moscas[a[1]])[0];
      if (par && troia(j, ...par)) pensar(j, `gastei ${TROIA} 🍬 num Cavalo de Troia contra ${MAPA[par[1]].nome}. REGRA: usar contra fronteiras com 8+ moscas.`);
    }
    return computadorAntes(j);
  };

  /* ---------- gráfico ---------- */
  function anotar() {
    hist.push([0, 1, 2, 3].map(k => terr(k).length));
    if (hist.length > 400) hist.shift();
    desenharGrafico();
  }

  function desenharGrafico() {
    const c = $("grafico"), w = c.width = c.clientWidth || 600, h = c.height = 180;
    const g = c.getContext("2d"), maior = Math.max(12, ...hist.flat());
    g.font = "11px system-ui"; g.fillStyle = "#8aa";
    g.fillText(`territórios por turno (topo: ${maior})`, 8, 14);
    [0, 1, 2, 3].forEach(k => {
      if (!hist.some(x => x[k])) return;
      g.strokeStyle = g.fillStyle = JOG[k].cor; g.lineWidth = 2.5; g.beginPath();
      hist.forEach((x, i) => {
        const px = 8 + i * (w - 16) / Math.max(1, hist.length - 1), py = h - 8 - x[k] / maior * (h - 30);
        i ? g.lineTo(px, py) : g.moveTo(px, py);
      });
      g.stroke();
      g.fillRect(w - 10, h - 11 - hist[hist.length - 1][k] / maior * (h - 30), 6, 6);
    });
  }

  /* ---------- guerra salva ---------- */
  function salvar() {
    if (E.turno < 2 && !conta.batalhas) return;  // não apaga a guerra salva com um jogo recém-aberto
    try { localStorage.setItem(CHAVE, JSON.stringify({ E: { ...E, escolha: null }, hist, conta, cronica: [...$("cronica").children].map(c => [c.textContent, c.className]) })); } catch (e) { /* sem espaço: segue sem salvar */ }
  }

  let salvo = null;
  try { salvo = JSON.parse(localStorage.getItem(CHAVE)); } catch (e) { /* salvamento estragado */ }
  if (salvo && salvo.E && salvo.E.dono && salvo.E.fim === null) {
    const b = document.createElement("button");
    b.id = "btnContinuar"; b.textContent = `↩ Continuar a guerra salva (turno ${salvo.E.turno})`;
    b.addEventListener("click", () => {
      if (ocupado || E.auto) return;
      Object.assign(E, salvo.E, { auto: false, vez: 0, pausado: false, escolha: null, confirmaNuke: null, fase: "reforco", movidas: {} });
      E.reforco = reforcoDe(0);
      hist = salvo.hist || []; conta = salvo.conta || conta;
      $("cronica").textContent = "";
      (salvo.cronica || []).slice().reverse().forEach(([t, c]) => Epico.verso(t, c));
      sel = alvo = null; nomear(); desenhar(); desenharGrafico(); b.remove();
      registrar("Guerra retomada de onde parou.");
    });
    document.querySelector(".menu").prepend(b);
  }

  /* ---------- créditos ---------- */
  function creditos() {
    if ($("creditos")) return;
    const tela = document.createElement("div"); tela.id = "creditos";
    const rolo = document.createElement("div"); rolo.className = "rolo";
    const linha = (texto, tag = "div", cor) => { const e = document.createElement(tag); e.textContent = texto; if (cor) e.style.color = cor; rolo.append(e); };
    linha("ENXAME", "h3"); linha("uma guerra em " + E.turno + " turnos");
    linha("Os enxames", "h3");
    [0, 1, 2, 3].forEach(k => { if (terr(k).length || conta.mortas[k]) linha(`${JOG[k].nome}: ${terr(k).length} territórios, ${conta.mortas[k]} moscas caídas em batalha`, "div", JOG[k].cor); });
    linha("Os números", "h3");
    linha(`${conta.batalhas} batalhas`); linha(`${conta.deuses} intervenções dos deuses`); linha(`${conta.troias} cavalos de Troia`);
    if (conta.maior) linha(`A batalha mais feroz: ${conta.maior.texto}`);
    linha("As heroínas", "h3");
    [...$("heroinas").children].forEach(x => linha(x.textContent));
    linha("A crônica", "h3");
    [...$("cronica").children].slice(0, 30).reverse().forEach(x => linha(x.textContent));
    linha("FIM", "h3");
    linha("Cada batalha foi decidida por cérebros de mosca simulados. O resto é história que o jogo contou.");
    const sair = document.createElement("button"); sair.textContent = "Fechar";
    sair.addEventListener("click", () => tela.remove());
    tela.append(sair, rolo); document.body.append(tela);
  }
  $("btnCreditos").addEventListener("click", creditos);

  /* ---------- ganchos ---------- */
  const { novo, turno, batalha, fim } = Epico;
  Epico.novo = () => { zerar(); novo(); setTimeout(anotar); };
  Epico.turno = n => {
    turno(n); troiaUsado = 0;
    if ($("deuses").checked && n > 2 && E.fim === null && Math.random() < .55) {
      const nomes = Object.keys(EVENTOS).sort(() => Math.random() - .5);
      nomes.some(evento);
    }
    anotar(); salvar();
  };
  Epico.batalha = b => {
    batalha(b);
    conta.batalhas++;
    conta.mortas[b.atacanteVence ? b.donoPara : b.donoDe] += b.perda;
    const tamanho = b.a + b.d, margem = Math.abs(b.r.a - b.r.d);
    if (!conta.maior || tamanho * 100 + margem > conta.maior.peso)
      conta.maior = { peso: tamanho * 100 + margem, texto: `${MAPA[b.de].nome} contra ${MAPA[b.para].nome}, ${b.r.a} a ${b.r.d}` };
    setTimeout(salvar);
  };
  Epico.fim = v => { fim(v); anotar(); localStorage.removeItem(CHAVE); setTimeout(creditos, 4500); };

  const desenharAntes = desenhar;
  desenhar = () => {
    desenharAntes();
    if (E.fim === null && !E.auto && !E.vez && !E.escolha) {
      botao(`🐴 Cavalo de Troia (${TROIA} 🍬)${alvo ? " em " + MAPA[alvo].nome : ""}`,
        () => { if (troia(0, sel, alvo)) { troiaUsado = 1; desenhar(); } },
        ocupado || troiaUsado || !podeTroia(0, sel, alvo), "especiais");
    }
  };

  const guia = document.createElement("details");
  guia.innerHTML = "<summary><b>Deuses, monstros e o Cavalo de Troia</b></summary>" +
    "<p>De vez em quando, na virada do turno, um deus ou monstro da Odisseia mexe no mapa: Ciclope, Sereias, Circe, Posêidon, Néctar, Aracne ou os ventos de Éolo. Dá para desligar em Configurações.</p>" +
    `<p><b>🐴 Cavalo de Troia (${TROIA} 🍬, 1 por turno):</b> escolha um território seu e um vizinho inimigo com 3 ou mais moscas. Metade das defensoras cai antes da batalha.</p>` +
    "<p>A guerra é salva a cada turno neste navegador; depois de recarregar a página, use <b>Continuar a guerra salva</b>. As heroínas não são salvas.</p>";
  $("ajuda").append(guia);

  window.Odisseia = { evento, troia, creditos, EVENTOS };
  zerar(); anotar(); desenhar();
})();
