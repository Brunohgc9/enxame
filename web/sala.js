/* montar o país e jogar com amigos.
   O navegador do anfitrião é quem manda no jogo; o servidor só leva fotos e ações de um lado a outro.
   Sem sala aberta o jogo não muda em nada. Texto de outro jogador só entra na tela por textContent. */
(() => {
  const ESTILOS = { ofensiva: "Ofensiva (+4 Hz ao atacar)", muralha: "Muralha (+4 Hz ao defender)", fartura: "Fartura (+2 de açúcar)", colmeia: "Colmeia (+2 de reforço)" };
  const GOVERNOS = ["República", "Monarquia", "Colmeia popular", "Conselho de anciãs", "Império", "Anarquia"];
  const BRASOES = ["🪰", "🦅", "🐉", "🌻", "⚡", "👑", "🔥", "🌙", "🍓", "🏴"];
  const COLONIA = JOG.map(j => ({ nome: j.nome, cor: j.cor }));
  const codigo = new URLSearchParams(location.hash.slice(1)).get("sala");
  const convidado = !!codigo;
  const ler = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem espaço */ } };
  const pais = { nome: "", lema: "", cor: convidado ? "#e0b32e" : "#d9534f", brasao: "🪰", estilo: "ofensiva", governo: GOVERNOS[0], ...ler("enxamePais") };
  if (!convidado && window.Carreira) { const x = Carreira.exercito; Object.assign(pais, { nome: x.nome, lema: x.lema, cor: x.cor, brasao: x.brasao, estilo: x.doutrina }); }

  const enviar = async (rota, corpo) => {
    const r = await fetch("/sala/" + rota, { method: "POST", headers: { "Content-Type": "application/json", ...CABECALHO }, body: JSON.stringify(corpo || {}) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.erro || "erro " + r.status);
    return j;
  };
  const el = (tag, texto, pai) => { const e = document.createElement(tag); if (texto) e.textContent = texto; if (pai) pai.append(e); return e; };
  const acao = (texto, f, pai, desligado) => { const b = el("button", texto, pai); b.disabled = !!desligado; b.onclick = f; return b; };

  el("style", `#salaCaixa{position:fixed;left:10px;top:70px;z-index:50;width:min(340px,94vw);max-height:80vh;overflow:auto;background:#0d1f2c;border:1px solid #3d6b88;border-radius:10px;padding:12px;box-shadow:0 8px 30px #000a;color:#eef2ea}
    #salaCaixa input:not([type=color]),#salaCaixa select{width:100%;margin:3px 0;padding:6px;border-radius:5px;border:1px solid #2c4a5e;background:#0b1a24;color:inherit}
    #salaCaixa small{opacity:.75;display:block;margin:4px 0}
    body.convidado header .transporte,body.convidado header .menu,body.convidado .dir,body.convidado .baixo,body.convidado #tvExtra,body.convidado #tvColuna,body.convidado #duelo,body.convidado .legenda,body.convidado .esq nav{display:none!important}
    body.convidado #salaCaixa{left:auto;right:10px}`, document.head);
  const caixa = el("div", "", document.body);
  caixa.id = "salaCaixa"; caixa.hidden = true;

  function formulario(pai) {
    el("b", "🏳 Montar o meu país", pai);
    const campo = (chave, tipo, dica, opcoes) => {
      const c = el(opcoes ? "select" : "input", "", pai);
      if (opcoes) for (const [v, t] of opcoes) c.add(new Option(t, v)); else { c.type = tipo; c.placeholder = dica; c.maxLength = chave === "nome" ? 24 : 60; }
      c.setAttribute("aria-label", dica); c.title = dica; c.value = pais[chave];
      c.onchange = () => { pais[chave] = c.value; guardar("enxamePais", pais); if (!convidado) vestirAnfitriao(); };
    };
    campo("nome", "text", "Nome do país");
    campo("lema", "text", "Lema");
    campo("cor", "color", "Cor da bandeira");
    campo("brasao", "", "Brasão", BRASOES.map(b => [b, b]));
    campo("estilo", "", "Estilo de guerra", Object.entries(ESTILOS));
    campo("governo", "", "Governo", GOVERNOS.map(g => [g, g]));
  }
  function vestirAnfitriao() {  // usa o "Meu exército" que o jogo já tem
    for (const [id, v] of [["exNome", pais.nome], ["exLema", pais.lema], ["exCor", pais.cor], ["exBrasao", pais.brasao], ["exDoutrina", pais.estilo]]) {
      const c = $(id); if (c) { c.value = v; c.dispatchEvent(new Event("change")); }
    }
  }

  function modoAnfitriao() {
    let aberta = false, amigos = {}, fila = [], turno = null, links = [], rede = false, ultima = "", resumo = "";
    const vestidos = {};
    const de = j => amigos[j];
    window.Sala = { amigos: () => amigos, turno: () => turno };

    function vestirAmigos() {
      for (const j of [1, 2]) {
        const a = de(j);
        if (a) { JOG[j].nome = `${a.pais.brasao} ${a.pais.nome || "Amigo " + j}`; JOG[j].cor = a.pais.cor; vestidos[j] = true; }
        else if (vestidos[j]) { Object.assign(JOG[j], COLONIA[j]); vestidos[j] = false; }
      }
    }
    // o estilo de guerra dos amigos vale o mesmo que o "Meu exército" do anfitrião
    const com = (j, e) => de(j)?.pais.estilo === e;
    const bonusAntes = Epico.bonus;
    let atacando = null;
    Epico.bonus = (t, j) => bonusAntes(t, j) + ((com(j, "ofensiva") && atacando === t) || (com(j, "muralha") && atacando !== t) ? 4 : 0);
    const rendaAntes = window.extraRenda;
    window.extraRenda = j => (rendaAntes?.(j) || 0) + (com(j, "fartura") ? 2 : 0);
    const reforcoAntes = window.extraReforcoSoc;
    window.extraReforcoSoc = j => (reforcoAntes?.(j) || 0) + (com(j, "colmeia") ? 2 : 0);
    const lutarAntes = lutar;
    lutar = async (a, b) => { atacando = a; try { return await lutarAntes(a, b); } finally { atacando = null; } };

    const destinoAntes = decidirDestino;
    decidirDestino = (atacante, para) => {
      if (!turno || turno.j !== atacante) return destinoAntes(atacante, para);
      return new Promise(ok => {
        const eu = turno;
        const t = setTimeout(() => eu.escolha?.("conquistar"), 40000);
        eu.escolha = d => { clearTimeout(t); eu.escolha = null; ok(d); };
      });
    };

    /* valida e aplica uma ação: só na vez do amigo e só com o que é dele */
    async function aplicar(a) {
      const j = turno.j, existe = t => Object.hasOwn(MAPA, t);
      const meu = t => existe(t) && E.dono[t] === j, outro = t => existe(t) && E.dono[t] !== j;
      const ativo = t => meu(t) && !E.vassalo[t] && !E.radio[t];
      const amigavel = t => window.aliados?.(j, E.dono[t]);
      if (a.tipo === "colocar" && turno.fase === "reforco" && ativo(a.t) && turno.reforco > 0) {
        E.moscas[a.t]++; mudarHumor(a.t, .03); if (!--turno.reforco) turno.fase = "ataque";
      } else if (a.tipo === "atacar" && turno.fase === "ataque" && ativo(a.de) && outro(a.para) && viz[a.de].includes(a.para) && E.moscas[a.de] >= 2 && !amigavel(a.para)) {
        sel = a.de; alvo = a.para; desenhar();
        await lutar(a.de, a.para);
        sel = alvo = null;
      } else if (a.tipo === "fimAtaque" && turno.fase !== "movimento") {
        turno.fase = "movimento";
      } else if (a.tipo === "mover" && turno.fase === "movimento" && meu(a.de) && meu(a.para) && viz[a.de].includes(a.para)) {
        if (E.moscas[a.de] - 1 - (turno.movidas[a.de] || 0) > 0) { E.moscas[a.de]--; E.moscas[a.para]++; turno.movidas[a.para] = (turno.movidas[a.para] || 0) + 1; }
      } else if (a.tipo === "comprar" && Object.hasOwn(CUSTO, a.item) && (a.item !== "nuclear" || apocalipse())) {
        if (["bomba", "nuclear", "gas"].includes(a.item) || meu(a.t)) comprar(j, a.item, a.t);
      } else if (a.tipo === "bombardear" && turno.fase === "ataque" && meu(a.de) && outro(a.para) && podeBombardear(a.de, a.para) && !amigavel(a.para)) {
        await bombardear(a.de, a.para);
      } else if (a.tipo === "gas" && meu(a.de) && outro(a.para) && podeGas(a.de, a.para)) {
        await lancarGas(a.de, a.para);
      } else if (a.tipo === "nuclear" && meu(a.de) && outro(a.para) && apocalipse()) {
        await lancarNuclear(a.de, a.para);
      } else if (a.tipo === "poder" && !turno.usouPoder && existe(a.t)) {
        const p = E.poder[j];
        const tipo = p === "espias" && outro(a.t) ? "roubar" : p === "propaganda" ? (meu(a.t) ? "animar" : "sabotar") : null;
        if (tipo && usarPoder(j, tipo, a.t)) turno.usouPoder = true;
      } else if (a.tipo === "cmd" && !turno.escolha) {
        sel = a.de || null; alvo = a.para || null;
        await window.Comandos?.executar(j, a.item, meu(a.de) ? a.de : null, existe(a.para) ? a.para : null);
        sel = alvo = null;
      } else if (a.tipo === "general" && meu(a.t)) {
        window.Carreira?.contratar(j, a.t);
      }
      desenhar();
    }

    const computadorAntes = computador;
    computador = async j => {
      if (!de(j) || de(j).ha > 20) return computadorAntes(j);
      const minha = partida;
      inicioDeTurno(j);
      if (!proprias(j).length) return;
      turno = { j, fase: "reforco", reforco: reforcoDe(j), movidas: {}, usouPoder: false, escolha: null, resta: 120 };
      fila = fila.filter(a => a.j !== j);
      registrar(`Vez de ${JOG[j].nome}: esperando o amigo jogar (2 minutos sem agir e as moscas assumem).`);
      let agiu = false, limite = Date.now() + 120000;
      desenhar();
      while (minha === partida && E.fim === null) {
        await livre();
        const i = fila.findIndex(a => a.j === j);
        if (i >= 0) {
          const a = fila.splice(i, 1)[0];
          agiu = true;
          if (a.tipo === "passar") break;
          try { await aplicar(a); } catch (e) { console.warn("ação do amigo:", e); }
          limite = Date.now() + 120000;
          continue;
        }
        turno.resta = Math.max(0, Math.round((limite - Date.now()) / 1000));
        if (Date.now() > limite || !de(j) || de(j).ha > 30 || !proprias(j).length) break;
        await dormir(250);
      }
      const sobra = turno.reforco;
      turno = null; sel = alvo = null;
      if (minha !== partida) return;
      if (!agiu && E.fim === null) {  // o amigo não apareceu: as moscas jogam a vez dele (sem pagar a renda duas vezes)
        const ini = inicioDeTurno;
        inicioDeTurno = k => { inicioDeTurno = ini; if (k !== j) ini(k); };
        return computadorAntes(j);
      }
      for (let n = sobra; n > 0 && proprias(j).length; n--) E.moscas[proprias(j).sort((a, b) => ameaca(b) - E.moscas[b] - (ameaca(a) - E.moscas[a]))[0]]++;
      desenhar();
    };

    const desenharAntes = desenhar;
    desenhar = () => {
      vestirAmigos(); desenharAntes();
      if (turno && !E.escolha) $("fase").textContent = `Vez de ${JOG[turno.j].nome} (amigo), esperando…`;
    };

    const abrirSala = async () => {
      const r = await enviar("abrir");
      const tunel = !["127.0.0.1", "localhost"].includes(location.hostname);  // Kaggle: o convite usa o endereço do túnel
      links = tunel ? [`${location.origin}/#sala=${r.codigo}`] : r.links;
      rede = tunel || r.rede; aberta = true; ultima = ""; guardar("enxameSalaAberta", true);
    };
    let erroSala = "";
    function pintar() {
      caixa.textContent = "";
      acao("✕ fechar", () => caixa.hidden = true, caixa);
      formulario(caixa);
      el("hr", "", caixa);
      el("b", "👥 Jogar com amigos", caixa);
      if (!aberta) {
        acao("Abrir sala", async () => {
          try { await abrirSala(); erroSala = ""; }
          catch (e) { erroSala = "Não consegui abrir a sala: " + e.message; registrar(erroSala); }
          pintar();
        }, caixa);
        if (erroSala) el("small", erroSala, caixa).style.color = "#ff8a80";
        return;
      }
      el("small", rede ? "Mande este link para os amigos:" : "Rede desligada: o link só funciona NESTE computador. Para chamar amigos, abra o jogo pelo jogar-com-amigos.bat.", caixa);
      for (const l of links) { const c = el("input", "", caixa); c.readOnly = true; c.value = l; c.onclick = () => c.select(); }
      for (const j of [1, 2]) el("small", de(j) ? `${JOG[j].nome} · ${de(j).pais.governo} · “${de(j).pais.lema}”${de(j).ha > 20 ? " (desconectado: as moscas jogam)" : ""}` : `${COLONIA[j].nome}: vaga (moscas)`, caixa);
      el("small", "Clique em “Passar a vez” para os amigos jogarem. Deixe esta aba visível.", caixa);
      acao("Fechar a sala", async () => { await enviar("fechar").catch(() => {}); aberta = false; amigos = {}; guardar("enxameSalaAberta", false); desenhar(); pintar(); }, caixa);
    }

    const abrir = acao("👥 País e amigos", () => { caixa.hidden = !caixa.hidden; if (!caixa.hidden) pintar(); }, document.querySelector(".menu"));
    abrir.className = "sec"; abrir.id = "btnSala";
    let tentativas = 0;
    const mudar = setInterval(() => { const x = $("tvExtra"); if (x) x.append(abrir); if (x || ++tentativas > 20) clearInterval(mudar); }, 500);
    if (ler("enxameSalaAberta")) abrirSala().catch(() => {});

    async function ciclo() {
      try {
        if (aberta) {
          const r = await enviar("acoes");
          amigos = {}; for (const a of r.jogadores) amigos[a.j] = a;
          for (const a of r.acoes) if (a.tipo === "olhar") window.Mesa?.mira(a);
          fila.push(...r.acoes.filter(a => a.tipo !== "olhar" && turno && a.j === turno.j));
          if (turno?.escolha) { const i = fila.findIndex(a => a.tipo === "destino" && ["conquistar", "subjugar", "libertar"].includes(a.item)); if (i >= 0) turno.escolha(fila.splice(i, 1)[0].item); }
          if (!r.aberta) aberta = false;
          const novo = r.jogadores.map(a => a.j + JSON.stringify(a.pais) + (a.ha > 20)).join();
          if (novo !== resumo) { resumo = novo; desenhar(); if (!caixa.hidden) pintar(); }
          const foto = JSON.stringify({ E, sel, alvo, jog: JOG.map(j => ({ nome: j.nome === "Você" ? "Anfitrião" : j.nome, cor: j.cor })),
            turno: turno && { j: turno.j, fase: turno.fase, reforco: turno.reforco, usouPoder: turno.usouPoder, escolha: !!turno.escolha, resta: turno.resta },
            apocalipse: apocalipse(), mesa: window.Mesa?.dados(), diario: [...$("diario").children].slice(0, 8).map(d => d.textContent.slice(0, 200)) });
          if (foto !== ultima) { await enviar("foto", { foto: JSON.parse(foto) }); ultima = foto; }
        }
      } catch (e) { console.warn("sala:", e.message); }
      setTimeout(ciclo, 800);
    }
    ciclo();
  }

  function modoConvidado() {
    let token = sessionStorage.getItem("enxameSala:" + codigo) || "", eu = null, foto = null, de = null, para = null, aviso = "", antes = "";
    document.body.classList.add("convidado");
    caixa.hidden = false;
    const agir = a => enviar("agir", { codigo, token, acao: a }).catch(e => { aviso = e.message; pintar(); });

    window.Sala = { eu: () => eu, agir };

    clicar = t => {
      if (!foto) return;
      const u = foto.turno, meu = foto.E.dono[t] === eu;
      if (u?.j === eu && u.fase === "reforco" && meu) { de = t; agir({ tipo: "colocar", t }); }
      else if (u?.j === eu && u.fase === "movimento" && meu && de && de !== t && viz[de].includes(t)) agir({ tipo: "mover", de, para: t });
      else if (meu) { de = t; para = null; }
      else para = t;
      mostrar();
    };

    function mostrar() {
      if (!foto) return pintar();
      E = Object.assign({}, foto.E, { pausado: false, auto: false, vez: foto.turno?.j || 1, escolha: null });
      foto.jog.forEach((j, k) => Object.assign(JOG[k], j));
      if (window.Carreira) Object.assign(Carreira.exercito, { nome: foto.jog[0].nome, cor: foto.jog[0].cor });
      ocupado = true; sel = de; alvo = para;
      window.Mesa?.receber(foto);
      try { desenhar(); } catch (e) { console.warn(e); }
      pintar();
    }

    function pintar() {
      if (!eu) return;
      caixa.textContent = "";
      acao("✕ voltar ao globo", () => document.body.classList.remove("maisAberto"), caixa);
      if (!foto) { el("b", "Você entrou! Esperando o anfitrião…", caixa); el("small", aviso, caixa); return; }
      const u = foto.turno, minha = u?.j === eu, G = foto.E, J = foto.jog;
      el("b", `${J[eu].nome} · turno ${G.turno}`, caixa).style.color = J[eu].cor;
      el("small", `${Object.values(G.dono).filter(d => d === eu).length} territórios · ${G.acucar[eu]} 🍬 · poder: ${PODERES[G.poder[eu]] || "nenhum"}`, caixa);
      el("small", "Objetivo secreto: " + G.obj[eu].texto, caixa);
      el("div", G.fim !== null ? `Fim de jogo${G.fim >= 0 ? ": vitória de " + J[G.fim].nome : ""}.` :
        !minha ? `Espere a sua vez (agora: ${u ? J[u.j].nome : "anfitrião e moscas"}).` :
        u.fase === "reforco" ? `SUA VEZ: clique nos seus territórios para pôr ${u.reforco} moscas.` :
        u.fase === "ataque" ? "SUA VEZ: clique num território seu e depois num vizinho inimigo." :
        "SUA VEZ: mova moscas (clique na origem e no vizinho seu) e passe a vez.", caixa);
      if (minha) el("small", `As moscas assumem em ${u.resta} s sem ação.`, caixa);
      const nome = t => t ? MAPA[t].nome : "—";
      el("small", `Selecionado: ${nome(de)} · Alvo: ${nome(para)}`, caixa);
      if (minha && G.fim === null) {
        const meu = de && G.dono[de] === eu, inim = para && G.dono[para] !== eu;
        if (u.escolha) for (const [d, t] of [["conquistar", "🏴 Conquistar"], ["subjugar", "⛓️ Subjugar"], ["libertar", "🕊️ Libertar"]]) acao(t, () => agir({ tipo: "destino", item: d }), caixa);
        if (u.fase === "ataque") {
          acao("⚔ Atacar", () => agir({ tipo: "atacar", de, para }), caixa, !(meu && inim && viz[de].includes(para) && G.moscas[de] >= 2));
          acao("💣 Bombardear", () => agir({ tipo: "bombardear", de, para }), caixa, !(meu && inim && G.caca[de] > 0 && G.bombas[eu] > 0));
          acao("Encerrar ataques", () => agir({ tipo: "fimAtaque" }), caixa);
        }
        acao("⏭ Passar a vez", () => agir({ tipo: "passar" }), caixa);
        el("small", "Compras e armas:", caixa);
        for (const [item, rotulo] of [["mosca", "Mosca"], ["operaria", "Operária"], ["caca", "Caça"], ["bomba", "Bomba"], ["gas", "Gás"], ...(foto.apocalipse ? [["nuclear", "☢ Nuclear"]] : [])])
          acao(`${rotulo} (${CUSTO[item]})`, () => agir({ tipo: "comprar", item, t: de }), caixa, G.acucar[eu] < CUSTO[item] || (!meu && !["bomba", "gas", "nuclear"].includes(item)));
        acao(`☣ Soltar gás (${G.gases[eu]})`, () => agir({ tipo: "gas", de, para }), caixa, !(meu && inim && G.gases[eu] > 0));
        if (foto.apocalipse) acao(`☢ Lançar nuclear (${G.nucleares[eu]})`, () => { if (confirm("Lançar a bomba nuclear?")) agir({ tipo: "nuclear", de, para }); }, caixa, !(meu && inim && G.nucleares[eu] > 0));
        if (["espias", "propaganda"].includes(G.poder[eu])) acao("✨ Usar poder no alvo/selecionado", () => agir({ tipo: "poder", t: para || de }), caixa, u.usouPoder || !(para || de));
        acao("★ General (8)", () => agir({ tipo: "general", t: de }), caixa, !meu || G.acucar[eu] < 8);
      }
      for (const linha of foto.diario) el("small", linha, caixa);
      if (aviso) el("small", aviso, caixa);
    }

    function entrar() {
      caixa.textContent = "";
      formulario(caixa);
      const erro = el("small", aviso, caixa);
      acao("Entrar na guerra", async () => {
        try {
          const r = await enviar("entrar", { codigo, token, pais });
          token = r.token; eu = r.j; sessionStorage.setItem("enxameSala:" + codigo, token);
          aviso = ""; pintar(); ciclo();
        } catch (e) { erro.textContent = e.message; }
      }, caixa);
    }
    async function ciclo() {
      try {
        const r = await enviar("ver", { codigo, token });
        eu = r.j;
        const texto = JSON.stringify(r.foto);
        if (texto !== antes || aviso) {
          if (foto && r.foto?.turno?.j !== foto.turno?.j) de = para = null;
          antes = texto; foto = r.foto; aviso = ""; mostrar();
        }
      } catch (e) { aviso = "Sem contato com a sala: " + e.message; pintar(); }
      setTimeout(ciclo, 1000);
    }
    entrar();
  }

  /* ================= os dois modos ================= */
  function modos() {
    el("style", `#entrada{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;gap:14px;align-items:center;justify-content:center;padding:20px;background:#0b1620f2;color:#eef2ea;text-align:center}
      #entrada button{width:min(420px,92vw);padding:16px;font-size:18px}#entrada button small{display:block;font-weight:400;font-size:13px;margin-top:4px}
      body.mundo #auto,body.mundo #proximo,body.mundo #btnSala{display:none!important}`, document.head);
    document.body.classList.toggle("mundo", MODO === "mundo");
    const continuar = () => { const b = $("btnContinuar"); if (b) b.click(); };
    function escolher(modo) {
      const atual = MODO || "sandbox";  // sem escolha ainda, a página está usando a guerra do sandbox
      sessionStorage.setItem("enxameModo", modo);
      if (modo !== atual) return location.reload();  // a guerra do outro modo já está salva; recarrega a deste
      if (!MODO) { continuar(); document.body.dataset.modo = "sandbox"; }
      $("entrada")?.remove();
      if (modo === "sandbox" && !ler("enxamePais")) $("btnSala")?.click();
    }
    function entrada() {
      if ($("entrada")) return;
      const tela = el("div", "", document.body); tela.id = "entrada";
      el("h2", "ENXAME", tela);
      const opcao = (titulo, texto, modo) => { const b = acao(titulo, () => escolher(modo), tela); el("small", texto, b); };
      opcao("🌍 Mundo das moscas", "As moscas jogam sozinhas; ninguém comanda. Continua de onde parou.", "mundo");
      opcao("🛠 Sandbox", "Você e os amigos jogam junto com as moscas: montar o país e abrir sala.", "sandbox");
      if (MODO || document.body.dataset.modo) acao("voltar ao jogo", () => tela.remove(), tela);
    }
    const botaoModos = acao("🔀 Modos", entrada, document.querySelector(".menu"));
    botaoModos.className = "sec"; botaoModos.id = "btnModos";
    let t = 0;
    const mudar = setInterval(() => { const x = $("tvExtra"); if (x) x.append(botaoModos); if (x || ++t > 20) clearInterval(mudar); }, 500);
    if (!MODO) { sessionStorage.setItem("enxameModo", "mundo"); return location.reload(); }
    setTimeout(() => {
      continuar();
      if (MODO === "sandbox" && !ler("enxamePais")) $("btnSala")?.click();  // ainda sem país: começa montando
      // no mundo das moscas o automático fica sempre ligado (também depois de "Novo jogo")
      if (MODO === "mundo") setInterval(() => { if (!E.auto && !ocupado && E.fim === null) alternarAuto(); }, 1500);
    }, 800);
  }

  addEventListener("hashchange", () => { if (location.hash.startsWith("#sala=") !== convidado) location.reload(); });
  if (convidado) modoConvidado();
  else { if (MODO !== "mundo") modoAnfitriao(); modos(); }
})();
