/* O jornal completo, o almanaque dos anos e o modo de segundo plano (janelinha, avisos, resumo). */
(() => {
  document.head.insertAdjacentHTML("beforeend", `<style>
    #jornal{border:0;border-radius:8px;background:#f2ecdd;color:#1e1a15;width:min(760px,94vw);max-height:90vh;padding:0}
    #jornal::backdrop{background:rgba(5,10,16,.75)}
    #jornal .cab{text-align:center;border-bottom:3px double #1e1a15;padding:14px 16px 8px}
    #jornal .cab h2{font:700 34px Georgia,serif;margin:0;color:#1e1a15}
    #jornal .corpo{padding:8px 20px 18px;columns:2 260px;column-gap:24px;font:14px/1.45 Georgia,serif}
    #jornal h3{font:700 12px system-ui;letter-spacing:.08em;color:#b3261e;border-bottom:1px solid #b3261e;margin:8px 0 4px;text-transform:uppercase}
    #jornal p{margin:0 0 6px;break-inside:avoid}
    #jornal .abas{display:flex;gap:6px;justify-content:center;margin-top:8px}
    #jornal button{border:1px solid #1e1a15;background:transparent;color:#1e1a15;border-radius:4px;padding:4px 12px;cursor:pointer;margin:0}
    #jornal button.on{background:#1e1a15;color:#f2ecdd}
  </style>`);
  const SECOES = [["Guerra", / × |⚔|☢|☣|✈|manobra|conquista|ataca|bomba|batalha|toma |⚰|guerra/i], ["Governo e povo", /🏛|✊|voto|eleiç|greve|protesto|conselho|🪧/i],
    ["Espionagem", /🕵|📻|⚠|boato/i], ["Economia", /🍬|açúcar|néctar|mercado|safra/i], ["Ciência e vida", /🧬|🥚|💡|🔬|larva|geração/i]];
  const secaoDe = t => SECOES.find(s => s[1].test(t))?.[0] || "Mundo";
  const ano = turno => 1 + Math.floor((turno - 1) / 12);
  const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const data = turno => `${MESES[(turno - 1) % 12]}/ano ${ano(turno)}`;
  const ouvintes = [];

  const registrarAntes = registrar;
  registrar = texto => {
    registrarAntes(texto);
    if (!E) return;
    E.jornal = E.jornal || [];
    E.jornal.push({ turno: E.turno, texto: String(texto) });
    if (E.jornal.length > 160) E.jornal.shift();
    ouvintes.forEach(f => f(String(texto)));
  };

  /* um retrato por ano, para o almanaque */
  function retrato() {
    E.anos = E.anos || [];
    const a = ano(E.turno);
    if (E.anos.some(x => x.ano === a)) return;
    const destaques = (E.jornal || []).filter(n => ano(n.turno) === a - 1 && /☢|Guerra civil|conquista|APROVADA|🧬|☣|rebela/i.test(n.texto)).slice(-5).map(n => n.texto);
    E.anos.push({ ano: a, terras: [0, 1, 2, 3].map(j => terr(j).length), moscas: Object.values(E.moscas).reduce((x, y) => x + y, 0), destaques });
  }
  const turnoAntes = inicioDeTurno;
  inicioDeTurno = j => { turnoAntes(j); if (j === 0 && E && E.fim === null) retrato(); };

  const caixa = document.createElement("dialog"); caixa.id = "jornal"; document.body.append(caixa);
  const el = (tag, texto, classe) => { const e = document.createElement(tag); if (texto) e.textContent = texto; if (classe) e.className = classe; return e; };
  function abrir(qual = "jornal") {
    caixa.textContent = "";
    const cab = el("div", "", "cab"), abas = el("div", "", "abas"), corpo = el("div", "", "corpo");
    cab.append(el("h2", qual === "jornal" ? "O Zumbido Diário" : "Almanaque da Guerra"), el("div", `Edição de ${data(E.turno)} · turno ${E.turno}`), abas);
    for (const [id, nome] of [["jornal", "Jornal"], ["almanaque", "Almanaque"]]) {
      const b = el("button", nome, id === qual ? "on" : ""); b.onclick = () => abrir(id); abas.append(b);
    }
    const x = el("button", "Fechar"); x.onclick = () => caixa.close(); abas.append(x);
    if (qual === "jornal") {
      const recentes = (E.jornal || []).filter(n => n.turno >= E.turno - 2 && !/^Seu enxame produziu|Velocidade|Modo /.test(n.texto)).reverse().filter((n, k, l) => l.findIndex(m => m.texto === n.texto) === k);  // sem notícia repetida
      for (const nome of ["Guerra", "Governo e povo", "Mundo", "Economia", "Espionagem", "Ciência e vida"]) {
        const itens = recentes.filter(n => secaoDe(n.texto) === nome).slice(0, 7);
        if (!itens.length) continue;
        corpo.append(el("h3", nome), ...itens.map(n => el("p", n.texto)));
      }
      if (!recentes.length) corpo.append(el("p", "Nada aconteceu ainda. Comece a guerra."));
    } else {
      for (const a of (E.anos || []).slice().reverse()) {
        corpo.append(el("h3", `Ano ${a.ano}`), el("p", [0, 1, 2, 3].filter(j => a.terras[j]).map(j => `${JOG[j].nome}: ${a.terras[j]}`).join(" · ") + ` · ${a.moscas} moscas no mundo`),
          ...a.destaques.map(t => el("p", t)));
      }
    }
    caixa.append(cab, corpo);
    if (!caixa.open) caixa.showModal();
  }

  /* ---------- segundo plano ---------- */
  // o navegador quase para os relógios de uma aba escondida: um relógio em outra linha de execução mantém a guerra andando
  const relogio = new Worker(URL.createObjectURL(new Blob(["onmessage=e=>setTimeout(()=>postMessage(e.data.id),e.data.ms)"], { type: "text/javascript" })));
  const esperas = new Map(), quadros = new Set();
  let proximo = -1;
  const soTimeout = window.setTimeout.bind(window), soLimpar = window.clearTimeout.bind(window), soQuadro = window.requestAnimationFrame.bind(window);
  relogio.onmessage = e => { const f = esperas.get(e.data); esperas.delete(e.data); f?.(); };
  const esperaOculta = (f, ms) => { const id = proximo--; esperas.set(id, f); relogio.postMessage({ id, ms }); return id; };
  window.setTimeout = (f, ms, ...a) => document.hidden && typeof f === "function" ? esperaOculta(() => f(...a), ms || 0) : soTimeout(f, ms, ...a);
  window.clearTimeout = id => id < 0 ? esperas.delete(id) : soLimpar(id);
  window.requestAnimationFrame = f => {
    const item = t => { if (quadros.delete(item)) f(t); };
    quadros.add(item);
    return soQuadro(item);
  };
  const girar = () => { if (!document.hidden) return; [...quadros].forEach(f => f(performance.now())); esperaOculta(girar, 100); };

  let saiu = null;
  addEventListener("visibilitychange", () => {
    if (document.hidden) { saiu = { hora: Date.now(), turno: E?.turno || 0, terras: [0, 1, 2].map(j => E ? terr(j).length : 0), n: E?.jornal?.length || 0 }; girar(); return; }
    document.title = "Enxame";
    if (saiu && E && Date.now() - saiu.hora > 30000 && E.turno > saiu.turno) {
      const t = [0, 1, 2].map(j => `${JOG[j].nome} ${saiu.terras[j]}→${terr(j).length}`).join(" · ");
      Epico.cartao(`Enquanto você esteve fora: ${E.turno - saiu.turno} turnos`, t, "#9fd0ff");
      abrir("jornal");
    }
  });
  let novas = 0;
  ouvintes.push(texto => {
    if (!document.hidden) { novas = 0; return; }
    if (!/☢|Guerra civil|vencem|☣|rebela/i.test(texto)) return;
    document.title = `(${++novas}) Enxame`;
    if (window.Notification?.permission === "granted") new Notification("Enxame", { body: texto.slice(0, 180), tag: "enxame" });
  });

  let mini = null;
  function pintarMini() {
    if (!mini) return;
    const d = mini.document; d.body.textContent = "";
    const h = d.createElement("div"); h.textContent = E?.jornal?.at(-1)?.texto || "A guerra ainda não começou.";
    h.style.cssText = "font:700 15px Georgia;border-left:5px solid #b3261e;padding:4px 8px;margin-bottom:8px";
    d.body.append(h);
    for (const j of [0, 1, 2, 3]) {
      const n = E ? terr(j).length : 0; if (!n) continue;
      const l = d.createElement("div"); l.style.cssText = "margin:4px 0;font:12px system-ui";
      const barra = d.createElement("div"); barra.style.cssText = `height:8px;border-radius:4px;background:${JOG[j].cor};width:${100 * n / Object.keys(MAPA).length}%`;
      l.append(`${JOG[j].nome}: ${n} territórios`, barra); d.body.append(l);
    }
    const rodape = d.createElement("div"); rodape.textContent = E ? `${data(E.turno)} · turno ${E.turno}` : ""; rodape.style.cssText = "font:11px system-ui;opacity:.7;margin-top:6px";
    d.body.append(rodape);
  }
  const desenharAntes = desenhar;
  desenhar = () => { desenharAntes(); pintarMini(); };
  ouvintes.push(pintarMini);

  const abas = $("abaMapa").parentElement;
  const botaoAba = (texto, acao, dica) => { const b = el("button", texto); b.title = dica; b.onclick = acao; abas.append(b); return b; };
  botaoAba("📰 Jornal", () => E && abrir("jornal"), "O jornal e o almanaque dos anos");
  if (window.documentPictureInPicture) botaoAba("🗔 Janelinha", async () => {
    mini = await documentPictureInPicture.requestWindow({ width: 320, height: 240 });
    mini.document.body.style.cssText = "margin:8px;background:#f2ecdd;color:#1e1a15";
    mini.addEventListener("pagehide", () => { mini = null; });
    pintarMini();
  }, "Uma janela pequena, por cima das outras, com o placar e a última manchete");
  if (window.Notification) botaoAba("🔔 Avisos", async e => {
    const botao = e.target, r = await Notification.requestPermission();
    botao.textContent = r === "granted" ? "🔔 Avisos ligados" : "🔕 Avisos bloqueados";
  }, "Avisa de bombas, guerras civis e vitórias quando o jogo está escondido");
  window.Jornal = { abrir };
})();
