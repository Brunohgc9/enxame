/* A mesa de jogo: quem está jogando, de quem é a vez, o que fazer agora e o que cada um acabou de fazer.
   Serve ao anfitrião, ao convidado e ao Mundo das moscas. Não muda regra nenhuma: os botões chamam as
   mesmas funções do jogo (o convidado manda as mesmas ações de antes). Nomes de outros jogadores só
   entram na tela por textContent. */
(() => {
  const convidado = location.hash.startsWith("#sala=");
  const el = (tag, classe, texto, pai) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto) e.textContent = texto; if (pai) pai.append(e); return e; };
  document.head.insertAdjacentHTML("beforeend", `<link rel="stylesheet" href="mesa.css">`);
  const jogadores = el("div", "", "", document.body); jogadores.id = "mesaJogadores";
  const doca = el("div", "", "", document.body); doca.id = "mesaDoca";
  const lances = el("div", "", "", document.body); lances.id = "mesaLances";
  const aviso = el("div", "", "", document.body); aviso.id = "mesaAviso"; aviso.hidden = true;
  document.body.classList.add("mesa");

  let lista = [], ultimoN = 0, visto = 0, remoto = null, lutando = false, focoJ = -1, focoAte = 0;
  const olhando = {};  // j -> {de, para, quando}: o que um amigo está escolhendo

  const nomeT = t => MAPA[t]?.nome || "";
  const vezDe = () => convidado ? (remoto?.turno ? remoto.turno.j : remoto?.mesa?.vez ?? 0) : (window.Sala?.turno?.()?.j ?? E.vez);
  const euSou = () => convidado ? window.Sala?.eu?.() : 0;
  function humanos() {  // j -> estado de quem é gente
    if (convidado) return remoto?.mesa?.humanos || {};
    if (MODO === "mundo") return {};
    const h = { 0: "online" };
    const a = window.Sala?.amigos?.() || {};
    for (const j in a) h[j] = a[j].ha > 20 ? "ausente" : "online";
    return h;
  }

  /* ---------- avisar e destacar um lance ---------- */
  let someAviso = 0;
  function anunciar(l, animar) {
    aviso.textContent = l.texto;
    aviso.style.borderColor = JOG[l.j]?.cor || "#fff";
    aviso.hidden = false;
    clearTimeout(someAviso);
    someAviso = setTimeout(() => aviso.hidden = true, 3500);
    const onde = l.para || l.de;
    if (animar && onde && window.TV3D) {
      TV3D.irPara(onde);
      if (l.de && l.para && window.Planeta) Planeta.voar(l.de, l.para, TV3D.hex(JOG[l.j].cor), l.tipo === "nuclear" ? "bomba" : l.tipo === "bombardeio" ? "bombardeio" : "ataque");
    }
  }
  function lance(j, tipo, texto, de, para, qtd) {  // só o anfitrião escreve a história; o convidado recebe
    const u = lista.at(-1);  // cliques seguidos no mesmo território viram uma linha só
    if (tipo === "reforco" && u?.tipo === tipo && u.j === j && u.para === para) {
      lista.pop(); qtd += u.qtd; texto = `${JOG[j].nome} pôs +${qtd} em ${nomeT(para)}`;
    }
    lista.push({ n: ++ultimoN, j, tipo, texto, qtd, de: de || null, para: para || null, q: Date.now() });
    lista = lista.slice(-8);
    anunciar(lista[lista.length - 1], false);
  }

  if (!convidado) {
    let antes = null;
    const foto = () => ({ partida, donos: { ...E.dono }, moscas: { ...E.moscas } });
    const envolver = (original, f) => async (de, para) => {
      const j = E.dono[de], alvoDe = E.dono[para];
      lutando = true;
      try { f.antes(j, de, para, alvoDe); const r = await original(de, para); f.depois?.(j, de, para, alvoDe); return r; }
      finally { lutando = false; antes = foto(); }
    };
    lutar = envolver(lutar, {
      antes: (j, de, para, d) => lance(j, "ataque", `⚔ ${JOG[j].nome} ataca ${nomeT(para)} (de ${JOG[d].nome})`, de, para),
      depois: (j, de, para, d) => { if (E.dono[para] !== d) lance(j, "conquista", `🏴 ${JOG[j].nome} tomou ${nomeT(para)}!`, null, para); },
    });
    bombardear = envolver(bombardear, { antes: (j, de, para) => lance(j, "bombardeio", `💣 ${JOG[j].nome} bombardeia ${nomeT(para)}`, de, para) });
    lancarNuclear = envolver(lancarNuclear, { antes: (j, de, para) => lance(j, "nuclear", `☢ ${JOG[j].nome} lança uma bomba nuclear em ${nomeT(para)}`, de, para) });
    lancarGas = envolver(lancarGas, { antes: (j, de, para) => lance(j, "gas", `☣ ${JOG[j].nome} solta gás em ${nomeT(para)}`, de, para) });
    // moscas postas e movidas: comparando o mapa de um instante com o do anterior
    setInterval(() => {
      if (typeof E === "undefined" || !E || lutando) return;
      const agora = foto();
      if (antes && antes.partida === agora.partida) {
        const mais = [], menos = [];
        for (const t in agora.moscas) {
          if (agora.donos[t] !== antes.donos[t]) continue;
          const d = agora.moscas[t] - antes.moscas[t];
          if (d > 0) mais.push([t, d]); else if (d < 0) menos.push([t, -d]);
        }
        const j = window.Sala?.turno?.()?.j ?? E.vez;
        for (const [t, n] of mais.slice(0, 3)) {
          if (agora.donos[t] !== j) continue;
          const origem = menos.find(([m]) => agora.donos[m] === j && viz[m].includes(t));
          lance(j, origem ? "mover" : "reforco", origem ? `➡ ${JOG[j].nome} moveu moscas de ${nomeT(origem[0])} para ${nomeT(t)}` : `${JOG[j].nome} pôs +${n} em ${nomeT(t)}`, origem?.[0], t, n);
        }
      }
      antes = agora;
    }, 350);
  }

  /* ---------- quem joga ---------- */
  let resumoJogadores = "";
  function pintarJogadores() {
    const h = humanos(), vez = vezDe(), eu = euSou();
    const linhas = [0, 1, 2, 3].filter(j => j < 3 || terr(j).length).map(j => ({
      j, nome: convidado && j === 0 && remoto?.jog?.[0] ? remoto.jog[0].nome : JOG[j].nome, cor: JOG[j].cor,
      tipo: j === eu && (MODO !== "mundo" || convidado) ? "VOCÊ" : h[j] ? "👤" : "",
      ausente: h[j] === "ausente", vez: E.fim === null && vez === j,
      t: terr(j).length, m: terr(j).reduce((s, t) => s + E.moscas[t], 0),
    }));
    const convidar = !convidado && MODO !== "mundo" && !(h[1] && h[2]);
    const assinatura = JSON.stringify([linhas, convidar]);
    if (assinatura === resumoJogadores) return;
    resumoJogadores = assinatura;
    jogadores.textContent = "";
    for (const l of linhas) {
      const b = el("button", "carta" + (l.vez ? " vez" : "") + (l.tipo ? " gente" : ""), "", jogadores);
      b.style.borderLeftColor = l.cor;
      b.title = "ver os territórios no globo";
      if (l.tipo) el("span", "selo", l.tipo + (l.ausente ? " caiu" : ""), b);
      el("b", "", l.nome, b).style.color = l.cor;
      el("small", "", `${l.t}⚑ ${l.m}🪰`, b);
      b.onclick = () => {
        focoJ = l.j; focoAte = Date.now() + 4000;
        const t = terr(l.j)[0];
        if (t && window.TV3D) TV3D.irPara(t);
      };
    }
    if (convidar) el("button", "convidar", "➕ Amigo", jogadores).onclick = () => $("btnSala")?.click();
  }

  /* ---------- o que fazer agora ---------- */
  let resumoDoca = "";
  function modelo() {  // {titulo, frase, passo, botoes:[texto, ação, desligado, principal]}
    const vez = vezDe(), eu = euSou(), botoes = [];
    if (E.fim !== null) return { titulo: E.fim >= 0 ? `Fim de jogo: ${JOG[E.fim].nome} venceu` : "Fim de jogo", frase: "", botoes };
    if (convidado) {
      const u = remoto?.turno;
      if (!u || u.j !== eu) {
        const quem = vez === 0 ? (remoto?.jog?.[0]?.nome || "o anfitrião") : JOG[vez]?.nome;
        return { titulo: `Vez de ${quem}`, frase: "", botoes: [] };
      }
      const G = remoto.E, meu = sel && G.dono[sel] === eu, inim = alvo && G.dono[alvo] !== eu;
      const agir = a => window.Sala.agir(a);
      const passo = u.fase === "reforco" ? 1 : u.fase === "ataque" ? 2 : 3;
      let frase;
      if (u.escolha) {
        for (const [d, t] of [["conquistar", "🏴 Conquistar"], ["subjugar", "⛓️ Subjugar"], ["libertar", "🕊️ Libertar"]]) botoes.push([t, () => agir({ tipo: "destino", item: d }), false, d === "conquistar"]);
        return { titulo: "Você conquistou!", frase: "", passo, botoes };
      }
      if (passo === 1) frase = `Toque nos seus países: +${u.reforco}`;
      else if (passo === 2) {
        frase = !meu ? "De onde atacar?" : !inim ? `${nomeT(sel)} → ?` : `${nomeT(sel)} → ${nomeT(alvo)}`;
        const pode = meu && inim && viz[sel].includes(alvo) && G.moscas[sel] >= 2;
        botoes.push(["⚔ ATACAR", () => agir({ tipo: "atacar", de: sel, para: alvo }), !pode, true]);
        botoes.push(["Mover ▶", () => agir({ tipo: "fimAtaque" })]);
      } else frase = "Origem, depois vizinho";
      if (passo > 1) botoes.push(["✔ Fim", () => agir({ tipo: "passar" }), false, passo === 3]);
      botoes.push(["ℹ", maisConvidado]);
      return { titulo: `SUA VEZ · ${u.resta}s`, frase, passo, botoes, minha: true };
    }
    if (MODO === "mundo") return { titulo: "Mundo das moscas", frase: "", botoes: [[E.pausado || !E.auto ? "▶ Continuar" : "⏸ Pausar", () => E.auto ? pausar() : alternarAuto()]] };
    const amigo = window.Sala?.turno?.();
    if (E.auto) return { titulo: "As moscas jogam por você", frase: "", botoes: [["⏸ Jogar eu", () => $("auto").click()]] };
    if (amigo) return { titulo: `Vez de ${JOG[amigo.j].nome} · ${amigo.resta}s`, frase: "", botoes };
    if (E.vez) return { titulo: `Vez de ${JOG[E.vez].nome}…`, frase: "", botoes };
    if (E.escolha) {
      for (const [d, t] of [["conquistar", "🏴 Conquistar"], ["subjugar", "⛓️ Subjugar"], ["libertar", "🕊️ Libertar"]]) botoes.push([t, () => E.escolha?.(d), false, d === "conquistar"]);
      return { titulo: "Você conquistou!", frase: "", passo: 2, botoes };
    }
    const passo = E.fase === "reforco" ? 1 : E.fase === "ataque" ? 2 : 3;
    let frase;
    if (passo === 1) {
      frase = `Toque nos seus países: +${E.reforco}`;
      botoes.push(["Distribuir", () => {
        const front = proprias(0).sort((a, b) => ameaca(b) - E.moscas[b] - (ameaca(a) - E.moscas[a]));
        for (let i = 0; E.reforco > 0 && front.length; i++, E.reforco--) E.moscas[front[i % front.length]]++;
        E.fase = "ataque"; sel = null; desenhar();
      }, ocupado]);
    } else if (passo === 2) {
      const pode = !ocupado && sel && alvo && E.dono[alvo] !== 0 && viz[sel].includes(alvo) && E.moscas[sel] >= 2;
      frase = ocupado ? "⚔ lutando…" : !sel ? "De onde atacar?" : !alvo ? `${nomeT(sel)} → ?` : `${nomeT(sel)} → ${nomeT(alvo)}`;
      botoes.push(["⚔ ATACAR", () => atacar(false), !pode, true]);
      botoes.push(["Até vencer", () => atacar(true), !pode]);
      botoes.push(["Mover ▶", () => { E.fase = "movimento"; sel = alvo = null; desenhar(); }, ocupado]);
    } else frase = "Origem, depois vizinho";
    if (passo > 1) botoes.push(["✔ Fim", () => $("proximo").click(), ocupado, passo === 3]);
    return { titulo: "SUA VEZ", frase, passo, botoes, minha: true };
  }
  const maisConvidado = () => document.body.classList.toggle("maisAberto");

  /* ---------- todos os comandos da guerra, na própria mesa ----------
     Espelha os botões que o jogo (e cada módulo) já cria: clicar aqui é clicar no original. */
  const GRUPOS = {
    "⚔ Armas e compras": ["compras", "especiais"],
    "🪖 Tropas": ["manobras", "unidades", "gens", "acoes"],
    "🏛 País": ["m2inv", "tecs", "m2bomba", "pauta", "exercito"],
    "🤝 Diplomacia": ["m2com", "friaBotoes"],
  };
  let aba_ = localStorage.getItem("mesaAba2") ?? "";
  const REPETIDOS = /^(Atacar|Encerrar ataques|Passar a vez|⚔ ATACAR|⚔ Atacar|⏭|✕|🪟)/;
  function comandos() {
    if (convidado) {
      const bs = [...document.querySelectorAll("#salaCaixa button")].filter(b => !REPETIDOS.test(b.textContent) && b.textContent !== "Encerrar ataques");
      const g = { "⚔ Armas e compras": bs.map(b => ({ raiz: "salaCaixa", b })) }, j = euSou();
      // o resto vem da mesma lista que o anfitrião confere ao executar
      for (const [nome, itens] of Object.entries(window.Comandos.lista(j, sel, alvo))) for (const x of itens) (g[nome] ||= []).push({
        b: { textContent: x.texto, disabled: x.off, title: x.titulo },
        fazer: () => window.Sala.agir({ tipo: "cmd", item: x.id, de: sel || "", para: alvo || "" }),
      });
      for (const k in g) if (!g[k].length) delete g[k];
      return g;
    }
    const grupos = {}, vistos = new Set();
    for (const b of document.querySelectorAll(".dir button, #acoes button, #compras button, #especiais button")) {
      if (vistos.has(b) || b.hidden || b.closest(".dir [hidden]")) continue;
      vistos.add(b);
      let p = b.parentElement;
      while (p && !p.id) p = p.parentElement;
      const id = p?.id || "";
      if (id === "acoes" && REPETIDOS.test(b.textContent)) continue;
      const g = Object.keys(GRUPOS).find(k => GRUPOS[k].includes(id)) || "⋯ Outros";
      (grupos[g] ||= []).push({ raiz: id, b });
    }
    return grupos;
  }
  const escolhas = () => convidado ? [] : [...document.querySelectorAll(".dir select")].filter(s => ["conduta", "politicaPresas"].includes(s.id));

  function pintarComandos(grupos) {
    const nomes = [...Object.keys(GRUPOS), "⋯ Outros"].filter(g => grupos[g]);
    if (!nomes.length) return;
    const abas = el("div", "abas", "", doca);
    if (!grupos[aba_]) aba_ = nomes[0];
    for (const g of nomes) el("button", g === aba_ ? "aba agora" : "aba", g, abas).onclick = () => {
      aba_ = g; localStorage.setItem("mesaAba2", aba_); resumoDoca = ""; pintarDoca();
    };
    if (convidado) { const p = window.Sociedade?.pauta?.(euSou()); if (p && aba_ === "🏛 País") el("p", "", "🗣 " + p.texto, doca); }
    if (!convidado) {
      el("button", "aba", "📋", abas).onclick = () => window.TVUI?.gaveta("turno");
      el("button", "aba", "🤖 Jogar sozinho", abas).onclick = () => $("auto").click();
    }
    if (!grupos[aba_]) return;
    const caixa = el("div", "comandos", "", doca);
    for (const { raiz, b, fazer } of grupos[aba_]) {
      if (b.disabled) continue;  // só o que dá para fazer agora
      const c = el("button", "", b.textContent, caixa), texto = b.textContent;
      c.disabled = b.disabled; c.title = b.title;
      c.onclick = fazer || (() => {  // o original pode ter sido recriado desde que a mesa foi desenhada
        const atual = b.isConnected ? b : [...($(raiz)?.querySelectorAll("button") || [])].find(x => x.textContent === texto);
        atual?.click();
      });
    }
    if (aba_ === "🪖 Tropas") for (const s of escolhas()) {
      const rotulo = el("label", "", s.id === "conduta" ? "Conduta de guerra " : "Prisioneiras ", caixa);
      const c = s.cloneNode(true); c.removeAttribute("id"); c.value = s.value; rotulo.append(c);
      c.onchange = () => { s.value = c.value; s.dispatchEvent(new Event("change")); };
    }
  }

  function pintarDoca() {
    const m = modelo(), grupos = m.minha ? comandos() : {};
    const assinatura = JSON.stringify([m.titulo, m.frase, m.passo, m.botoes.map(b => [b[0], !!b[2], !!b[3]]), aba_,
      Object.entries(grupos).map(([g, bs]) => [g, bs.map(x => [x.b.textContent, x.b.disabled])]), escolhas().map(s => s.value)]);
    if (assinatura === resumoDoca) return;
    resumoDoca = assinatura;
    doca.textContent = "";
    doca.classList.toggle("minha", !!m.minha);
    const topo = el("div", "topo", "", doca);
    el("b", "", m.titulo, topo);
    if (m.frase) el("p", "", m.frase, doca);
    const fila = el("div", "fila", "", doca);
    for (const [texto, acao, desligado, principal] of m.botoes) {
      const b = el("button", principal ? "principal" : "", texto, fila);
      b.disabled = !!desligado;
      b.onclick = acao;
    }
    if (m.minha) {
      el("button", aba_ ? "mais aberto" : "mais", "⚙", fila).onclick = () => {
        aba_ = aba_ ? "" : "⚔ Armas e compras"; localStorage.setItem("mesaAba2", aba_); resumoDoca = ""; pintarDoca();
      };
      if (aba_) pintarComandos(grupos);
    }
  }
  let folga = -1;
  function abrirEspaco() {
    const tela = $("tvCena"), h = doca.offsetHeight ? Math.min(doca.offsetHeight + 20, innerHeight * .34) : 0;
    if (!tela || Math.abs(h - folga) < 4) return;
    folga = h; tela.style.height = h ? `calc(100% - ${Math.round(h)}px)` : "";
  }

  let resumoLances = "";
  function pintarLances() {
    const itens = (convidado ? remoto?.mesa?.lances || [] : lista).slice(-5).reverse();
    const escolhas = Object.entries(olhando).filter(([, o]) => Date.now() - o.quando < 8000 && o.de)
      .map(([j, o]) => ({ j: +j, texto: `👀 ${JOG[j].nome} está mirando: ${nomeT(o.de)}${o.para ? " → " + nomeT(o.para) : ""}` }));
    const assinatura = JSON.stringify([itens.map(l => l.n), escolhas]);
    if (assinatura === resumoLances) return;
    resumoLances = assinatura;
    lances.textContent = "";
    el("h4", "", "O QUE ESTÁ ACONTECENDO", lances);
    for (const l of [...escolhas, ...itens]) {
      const p = el("p", "", l.texto, lances);
      p.style.borderLeftColor = JOG[l.j]?.cor || "#888";
      const onde = l.para || l.de;
      if (onde) p.onclick = () => window.TV3D?.irPara(onde);
    }
    if (!itens.length && !escolhas.length) el("small", "", "Nenhuma jogada ainda.", lances);
  }

  /* o convidado mostra aos outros o que está escolhendo */
  let mirando = "";
  function contarMira() {
    if (!convidado || remoto?.turno?.j !== euSou()) return;
    const m = (sel || "") + (alvo || "");
    if (m && m !== mirando) { mirando = m; window.Sala.agir({ tipo: "olhar", de: sel || "", para: alvo || "" }); }
  }

  // o convidado também vê brilhar onde pode clicar
  const desenharAntes = desenhar;
  desenhar = () => {
    desenharAntes();
    if (!convidado || !remoto?.turno || remoto.turno.j !== euSou()) return;
    const eu = euSou(), f = remoto.turno.fase;
    for (const t in MAPA) {
      const meu = E.dono[t] === eu;
      const pode = f === "reforco" ? meu : f === "ataque" ? (sel ? !meu && viz[sel].includes(t) : meu && E.moscas[t] >= 2) : meu;
      if (pode && t !== sel && t !== alvo) formas[t].classList.add("pode");
    }
  };

  function ciclo() {
    if (typeof E !== "undefined" && E && (!convidado || remoto)) {
      try { pintarJogadores(); pintarDoca(); pintarLances(); contarMira(); abrirEspaco(); } catch (e) { console.warn("mesa:", e); }
    }
    setTimeout(ciclo, 300);
  }
  ciclo();

  window.Mesa = {
    // o que o anfitrião manda junto com a foto da partida
    dados: () => ({ vez: E.vez, humanos: humanos(), lances: lista }),
    receber(foto) {  // no convidado
      const primeira = !remoto;
      remoto = foto;
      document.body.classList.add("entrou");
      for (const l of foto.mesa?.lances || []) if (l.n > visto) { visto = l.n; if (!primeira) anunciar(l, true); }
    },
    mira(a) { olhando[a.j] = { de: a.de, para: a.para, quando: Date.now() }; },
    // letreiros do globo: quem é gente ganha uma marca, e o último lance pisca
    marca: j => !humanos()[j] ? "" : j === euSou() ? "⭐ " : "👤 ",
    destaque(t) {
      if (Date.now() < focoAte && E.dono[t] === focoJ) return "foco";
      const l = (convidado ? remoto?.mesa?.lances : lista)?.at(-1);
      return l && Date.now() - l.q < 3500 && (l.de === t || l.para === t) ? "lance" : "";
    },
  };
})();
