/* Teste de todas as guerras. Abra o jogo com ?autoteste no endereço (ex.: http://127.0.0.1:8765/?autoteste)
   e clique no botão. Ele usa uma partida descartável: o seu jogo salvo não é alterado. */
(() => {
  "use strict";
  if (!new URLSearchParams(location.search).has("autoteste")) return;
  const erros = [], linhas = [];
  addEventListener("error", e => erros.push(e.message + " @ " + (e.filename || "").split("/").pop() + ":" + e.lineno));
  addEventListener("unhandledrejection", e => erros.push("promessa: " + (e.reason?.message || e.reason)));
  const esperar = ms => new Promise(r => setTimeout(r, ms));

  async function rodar(segundosDeGuerra = 90) {
    Storage.prototype.setItem = () => {};  // nada do teste vai para o disco (recarregar volta ao seu jogo)
    linhas.length = erros.length = 0;
    const de = () => Object.keys(MAPA).find(t => E.dono[t] === 0 && viz[t].some(v => E.dono[v] === 1));
    let a, b;
    function preparar() {
      window.SEM_CEREBRO = true;  // aqui se testam as regras; o cérebro e o servidor são testados pelo testar.py
      novoJogo();
      $("rapida").checked = true; $("vel").value = "16"; $("apocalipse").checked = true;
      a = de(); b = viz[a].find(v => E.dono[v] === 1);
      E.moscas[a] = 40; E.moscas[b] = 12;
      for (const j of [0, 1, 2]) { E.acucar[j] = 400; (E.ciencia ||= [])[j] = 200; }
      E.fase = "ataque"; ocupado = false; sel = a; alvo = b; desenhar();
    }
    async function caso(nome, f, limite = 20000) {
      const antes = erros.length;
      let ok, motivo = "";
      try { preparar(); ok = await Promise.race([Promise.resolve(f()), esperar(limite).then(() => { throw new Error(`demorou mais de ${limite / 1000} s`); })]); }
      catch (e) { ok = false; motivo = e.message; }
      await esperar(30);
      if (erros.length > antes) { ok = false; motivo = erros.slice(antes).join("; "); }
      linhas.push({ nome, ok: ok !== false, motivo });
    }
    const soma = () => E.moscas[a] + E.moscas[b];

    await caso("batalha comum", async () => { const n = soma(); await lutar(a, b); return soma() < n; });
    for (const tipo of ["mosca", "operaria", "caca", "bomba", "gas", "nuclear"]) await caso("comprar " + tipo, () => comprar(0, tipo, a));
    await caso("bombardeio com caça", async () => { comprar(0, "caca", a); comprar(0, "bomba", a); const n = E.moscas[b]; await bombardear(a, b); return E.moscas[b] < n; });
    await caso("arma química", async () => { comprar(0, "gas", a); const n = E.gases[0]; await lancarGas(a, b); return E.gases[0] < n; });
    await caso("bomba nuclear", async () => {
      E.nucleares[0] = 1; E.tec && delete E.tec[1]; const n = E.moscas[b]; await lancarNuclear(a, b); return E.nucleares[0] === 0 && E.moscas[b] < n;
    });
    for (const k of Object.keys(Guerra.UN)) await caso("unidade: " + Guerra.UN[k].nome, () => { Guerra.comprarUn(0, k, a); return Guerra.nivel(a, k) > 0; });
    for (const k of Object.keys(Guerra.TEC)) await caso("pesquisa: " + Guerra.TEC[k].nome, () => { Guerra.pesquisar(0, k); return !!E.tec?.[0]?.[k]; });
    for (const k of Object.keys(Guerra.MANOBRAS)) await caso("manobra: " + Guerra.MANOBRAS[k].nome, async () => { E.manobraDe = { 1: k }; const n = soma(); await lutar(b, a); return soma() < n; });
    await caso("paraquedistas", async () => { Guerra.comprarUn(0, "salto", a); const houve = await Guerra.saltar(a, b); return houve && Guerra.nivel(a, "salto") === 0; });
    for (const area of Object.keys(Nacao.AREAS)) await caso("investir: " + Nacao.AREAS[area].nome, () => { const n = Nacao.nivel(0, area); Nacao.investir(0, area); return Nacao.nivel(0, area) > n; });
    await caso("comércio e embargo", () => { Nacao.lacar(0, 1, "comercio"); const c = !!E.mundo2.laco["0-1"]; Nacao.lacar(0, 1, "embargo"); return c && E.mundo2.laco["0-1"].tipo === "embargo"; });
    await caso("programa atômico", () => { const n = E.acucar[0]; Nacao.avancar(0); return E.acucar[0] < n; });
    await caso("aliança e traição", () => { Aliancas.aliar(0, 1, ""); const c = aliados(0, 1); Aliancas.trair(0, 1); return c && !aliados(0, 1); });
    for (const [i, [texto]] of Fria.acoes.entries()) await caso("guerra fria: " + texto, () => Fria.agir(0, i, b));
    await caso("cavalo de Troia", () => { const n = E.acucar[0]; if (!Troia.pode(0, a, b)) return false; Troia.usar(0, a, b); return E.acucar[0] < n; });
    await caso("general", () => { const n = E.acucar[0]; Carreira.contratar(0, a); return E.acucar[0] < n; });
    await caso("vitória encerra a guerra", () => { for (const t of Object.keys(MAPA)) E.dono[t] = 0; checarFim(0); return E.fim === 0; });
    await caso("comandos do amigo (todos)", async () => {
      E.fase = "reforco"; const meu = b, outro = a;
      for (const x of Object.values(Comandos.lista(1, meu, outro)).flat()) await Comandos.executar(1, x.id, meu, outro);
      return true;
    }, 60000);

    // guerra inteira, sem parar: as moscas jogam sozinhas até o tempo acabar, recomeçando quando alguém vence
    preparar();
    window.SEM_CEREBRO = false;  // na guerra longa as moscas voltam a consultar o cérebro
    let turnos = 0, vitorias = 0, ultimo = 1, invalido = "";
    const fim = Date.now() + segundosDeGuerra * 1000, antes = erros.length;
    alternarAuto();
    while (Date.now() < fim) {
      await esperar(500);
      if (E.turno > ultimo) turnos += E.turno - ultimo;
      ultimo = E.turno;
      for (const t of Object.keys(MAPA)) if (!(E.moscas[t] >= 0) || ![0, 1, 2, 3].includes(E.dono[t])) invalido = `${MAPA[t].nome}: ${E.moscas[t]} moscas, dono ${E.dono[t]}`;
      if (E.fim !== null) { vitorias++; novoJogo(); $("rapida").checked = true; ultimo = 1; }
      if (!E.auto && !ocupado && E.fim === null) alternarAuto();
      linhas.parcial = `${turnos} turnos, ${vitorias} vitórias`;
    }
    if (E.auto) alternarAuto();
    linhas.push({ nome: `guerra automática (${turnos} turnos, ${vitorias} guerras vencidas)`, ok: turnos > 0 && !invalido && erros.length === antes,
      motivo: invalido || erros.slice(antes, antes + 3).join("; ") });
    return { total: linhas.length, falhas: linhas.filter(x => !x.ok), erros: [...new Set(erros)].slice(0, 10), linhas };
  }
  window.Autoteste = { rodar };

  const botao = document.createElement("button");
  botao.textContent = "▶ Testar todas as guerras";
  botao.style.cssText = "position:fixed;right:10px;top:50px;z-index:99;padding:10px 14px;font:700 14px system-ui;background:#ffd21a;color:#14100a;border:0;border-radius:8px";
  botao.onclick = async () => {
    botao.disabled = true; botao.textContent = "Testando (uns 2 min)…";
    const r = await rodar();
    const tela = document.createElement("pre");
    tela.style.cssText = "position:fixed;inset:60px 20px 20px;z-index:99;overflow:auto;background:#0b1620f5;color:#eef2ea;padding:16px;font:14px/1.5 monospace;border-radius:10px";
    tela.textContent = `${r.total - r.falhas.length} de ${r.total} passaram\n\n` + r.linhas.map(x => `${x.ok ? "✅" : "❌"} ${x.nome}${x.ok ? "" : "  " + x.motivo}`).join("\n") + "\n\nRecarregue a página para voltar ao seu jogo.";
    document.body.append(tela);
    botao.textContent = "Pronto";
  };
  addEventListener("DOMContentLoaded", () => document.body.append(botao));
})();
