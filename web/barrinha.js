/* Modo barrinha (no espírito de "taskbar hero"): uma faixa baixa, por cima dos outros programas, com os
   exércitos marchando enquanto a guerra segue na aba do jogo. Só mostra o que o jogo já calculou. */
(() => {
  let janela = null, batalha = null, rapidaAntes = false;
  const lutarAntes = lutar;
  lutar = (de, para) => { batalha = { de, para, a: E.dono[de], d: E.dono[para], quando: Date.now() }; return lutarAntes(de, para); };

  async function abrir() {
    if (janela && !janela.closed) return janela.focus();
    try {
      janela = window.documentPictureInPicture
        ? await documentPictureInPicture.requestWindow({ width: 640, height: 130 })
        : window.open("", "enxameBarrinha", "popup,width=640,height=160");
    } catch (e) { janela = window.open("", "enxameBarrinha", "popup,width=640,height=160"); }
    if (!janela) return registrar("O navegador não deixou abrir a barrinha: permita janelas para este endereço.");
    const d = janela.document;
    d.title = "Enxame";
    d.body.textContent = "";
    d.body.style.cssText = "margin:0;background:#0b1020;color:#eee;font:12px 'Segoe UI',system-ui;overflow:hidden;user-select:none";
    const topo = d.body.appendChild(d.createElement("div"));
    topo.style.cssText = "display:flex;gap:6px;align-items:center;padding:3px 6px;white-space:nowrap";
    const placar = topo.appendChild(d.createElement("span"));
    placar.style.cssText = "flex:1;overflow:hidden";
    const botao = (texto, f) => {
      const b = topo.appendChild(d.createElement("button"));
      b.textContent = texto; b.onclick = f;
      b.style.cssText = "border:0;border-radius:3px;background:#26304f;color:#fff;padding:2px 8px;cursor:pointer;font:inherit";
      return b;
    };
    const auto = botao("", () => E.auto ? pausar() : alternarAuto());
    botao("⛶ Jogo", () => window.focus());
    const tela = d.body.appendChild(d.createElement("canvas"));
    const noticia = d.body.appendChild(d.createElement("div"));
    noticia.style.cssText = "position:fixed;left:6px;right:6px;bottom:2px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;text-shadow:0 0 3px #000";
    // sem animações na aba escondida: a guerra não fica esperando desenho que o navegador não faz
    rapidaAntes = $("rapida").checked;
    $("rapida").checked = true;

    let t = 0;
    const mosca = (g, x, y, cor, lado, fase) => {
      g.fillStyle = "#dfe7ff99";
      const asa = Math.sin(fase * 3) * 2.5;
      g.beginPath(); g.ellipse(x - 2 * lado, y - 4 - asa / 2, 4, 2 + Math.abs(asa) / 2, -.5 * lado, 0, 7); g.fill();
      g.fillStyle = cor;
      g.beginPath(); g.ellipse(x, y, 6, 4, 0, 0, 7); g.fill();
      g.fillStyle = "#c0161a";
      g.beginPath(); g.arc(x + 5 * lado, y - 1, 2.4, 0, 7); g.fill();
    };
    const relogio = janela.setInterval(() => {
      if (!E || !E.dono) return;
      t += .12;
      const w = tela.width = janela.innerWidth, h = tela.height = Math.max(40, janela.innerHeight - 26), g = tela.getContext("2d");
      g.fillStyle = "#1d2a1d"; g.fillRect(0, h - 22, w, 22);
      const vivos = [0, 1, 2, 3].filter(j => terr(j).length);
      placar.textContent = "";
      for (const j of vivos) {
        const s = placar.appendChild(d.createElement("span"));
        s.style.cssText = `color:${JOG[j].cor};font-weight:700;margin-right:10px`;
        s.textContent = `${JOG[j].nome} ${terr(j).length}⚑ ${terr(j).reduce((n, x) => n + E.moscas[x], 0)}🪰`;
      }
      const lutando = batalha && Date.now() - batalha.quando < 6000;
      const chao = h - 26;
      if (lutando) {  // os dois lados se encontram no meio; quantas moscas aparecem segue o tamanho dos territórios
        const k = Math.min(1, (Date.now() - batalha.quando) / 2500);
        for (const [t2, j, lado] of [[batalha.de, batalha.a, 1], [batalha.para, batalha.d, -1]]) {
          const n = Math.max(1, Math.min(14, E.moscas[t2] || 1));
          for (let i = 0; i < n; i++) {
            const x = w / 2 - lado * ((1 - k) * (w / 2 - 40) + 14 + (i % 7) * 15) + Math.sin(t * 4 + i) * 3;
            mosca(g, x, chao - Math.floor(i / 7) * 14 + Math.sin(t * 5 + i * 2) * 4, JOG[j].cor, lado, t * 3 + i);
          }
        }
        if (k >= 1) { g.font = "18px system-ui"; g.fillText("💥", w / 2 - 9, chao + 4 + Math.sin(t * 12) * 3); }
      } else {  // em paz: cada colônia patrulha o seu pedaço
        vivos.forEach((j, q) => {
          const larg = w / vivos.length, n = Math.min(10, terr(j).length);
          for (let i = 0; i < n; i++) {
            const vai = Math.sin(t * .6 + i * 1.7 + j), x = q * larg + larg / 2 + vai * (larg / 2 - 16);
            mosca(g, x, chao - (i % 3) * 11 + Math.sin(t * 4 + i) * 2, JOG[j].cor, Math.cos(t * .6 + i * 1.7 + j) > 0 ? 1 : -1, t * 2 + i);
          }
        });
      }
      auto.textContent = E.fim !== null ? "fim" : E.auto ? (E.pausado ? "▶ continuar" : "⏸ pausar") : "▶ moscas jogam por mim";
      noticia.textContent = lutando ? `⚔ ${MAPA[batalha.de].nome} ataca ${MAPA[batalha.para].nome}`
        : E.fim !== null ? "A guerra acabou." : !E.auto && E.vez === 0 ? "É a sua vez!" : ($("diario").firstElementChild?.textContent || "");
    }, 120);
    janela.addEventListener("pagehide", () => { janela.clearInterval(relogio); $("rapida").checked = rapidaAntes; janela = null; });
  }

  const botao = document.createElement("button");
  botao.id = "tvBarrinha"; botao.textContent = "▁ Modo barrinha"; botao.className = "sec";
  botao.onclick = abrir;
  let tentativas = 0;
  const encaixar = setInterval(() => {
    const x = $("tvExtra");
    (x || document.querySelector(".menu")).append(botao);
    if (x || ++tentativas > 20) clearInterval(encaixar);
  }, 500);
  window.Barrinha = { abrir };
})();
