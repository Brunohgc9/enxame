/* Os comandos da guerra para o amigo (colônia j). Uma lista só: o convidado a desenha como botões e o
   anfitrião a usa para conferir e executar o que chegar. As regras são as mesmas funções do jogo. */
window.Comandos = (() => {
  const doTurno = (mapa, j) => E[mapa]?.[j] === E.turno;
  const marcar = (mapa, j) => { (E[mapa] ||= {})[j] = E.turno; };
  const CONDUTAS = [["leis", "Respeitar as leis da guerra"], ["saquear", "Saquear quando der"], ["semlimites", "Guerra sem limites"]];
  const PRESAS = [["trocar", "Trocar prisioneiras"], ["manter", "Prisioneiras trabalham"], ["libertar", "Libertar prisioneiras"]];

  // grupos -> [{id, texto, titulo, off, fazer}]; de = território seu escolhido, para = alvo
  function lista(j, de, para) {
    const meu = !!de && E.dono[de] === j, inim = !!para && E.dono[para] !== j;
    const g = { "⚔ Armas e compras": [], "🪖 Tropas": [], "🏛 País": [], "🤝 Diplomacia": [] };
    const c = (grupo, id, texto, off, fazer, titulo) => g[grupo].push({ id, texto, off: !!off, fazer, titulo: titulo || "" });
    const marcado = (atual, k) => (atual === k ? "✅ " : "");

    const T = window.Troia;
    if (T) c("⚔ Armas e compras", "troia", `🐴 Cavalo de Troia (${T.custo} 🍬)`, doTurno("troiaDe", j) || !meu || !T.pode(j, de, para), () => { if (T.usar(j, de, para)) marcar("troiaDe", j); });

    const G = window.Guerra;
    if (G) {
      for (const [k, m] of Object.entries(G.MANOBRAS)) c("🪖 Tropas", "m:" + k, `${marcado(E.manobraDe?.[j] || "frontal", k)}${m.icone} ${m.nome}`, false, () => { (E.manobraDe ||= {})[j] = k; }, m.texto);
      for (const [k, u] of Object.entries(G.UN)) c("🪖 Tropas", "u:" + k, `${u.icone} ${u.nome} ${meu ? G.nivel(de, k) + "/" + u.max : ""} (${u.custo})`, !meu || E.acucar[j] < u.custo || G.nivel(de, k) >= u.max, () => G.comprarUn(j, k, de), u.texto);
      if (meu && G.nivel(de, "salto")) c("🪖 Tropas", "salto", "🪂 Saltar sobre o alvo", !inim || E.moscas[de] < 2 || !alcance(de).includes(para) || window.aliados?.(j, E.dono[para]), async () => { await G.saltar(de, para); });
      for (const [k, t] of Object.entries(G.TEC)) {
        const tem = !!E.tec?.[j]?.[k];
        c("🏛 País", "tec:" + k, `${tem ? "✅" : "🔬"} ${t.nome}${tem ? "" : ` (${t.custo} ciência)`}`, tem || (E.ciencia?.[j] || 0) < t.custo, () => G.pesquisar(j, k), t.texto);
      }
    }
    c("🪖 Tropas", "treinar", doTurno("treinouDe", j) ? "Treinado neste turno" : "Treinar minhas moscas", doTurno("treinouDe", j), async () => {
      marcar("treinouDe", j);
      const r = await pedir("/treinar", { c: j });
      if (r) { guardarMemoria(r.memoria); E.hist[j].push(r.a); registrar(`${JOG[j].nome} treinou as moscas: ${r.a} esticadas de tromba.`); }
    });
    for (const [k, t] of CONDUTAS) c("🪖 Tropas", "c:" + k, marcado(E.condutaDe?.[j] || "saquear", k) + t, false, () => { (E.condutaDe ||= {})[j] = k; });
    for (const [k, t] of PRESAS) c("🪖 Tropas", "p:" + k, marcado(E.presasDe?.[j] || "trocar", k) + t, false, () => { (E.presasDe ||= {})[j] = k; });

    const N = window.Nacao;
    if (N?.AREAS) {
      for (const [a, x] of Object.entries(N.AREAS)) {
        const n = N.nivel(j, a);
        c("🏛 País", "i:" + a, `${x.icone} ${x.nome} ${n}/${N.MAXIMO}${n < N.MAXIMO ? ` (${N.custo(n)} 🍬)` : ""}`, n >= N.MAXIMO || E.acucar[j] < N.custo(n), () => N.investir(j, a), x.texto);
      }
      const p = E.mundo2?.atomo?.[j] || { etapa: 0, pronta: 0 }, e = N.ETAPAS[p.etapa];
      if (apocalipse() && e) c("🏛 País", "atomo", `⚛ ${e.nome} (${e.acucar} 🍬${e.ciencia ? `, ${e.ciencia} ciência` : ""})`, p.pronta > E.turno || E.acucar[j] < e.acucar || (E.ciencia?.[j] || 0) < e.ciencia, () => N.avancar(j));
    }
    const pauta = window.Sociedade?.pauta?.(j);
    if (pauta) pauta.opcoes.forEach(([texto, custo], i) => c("🏛 País", "pauta:" + i, `🗣 ${texto}`, E.acucar[j] < custo, () => window.Sociedade.responder(j, i), pauta.texto));

    for (const k of [0, 1, 2]) {
      if (k === j || !terr(k).length) continue;
      const nome = JOG[k].nome, l = E.mundo2?.laco?.[[j, k].sort().join("-")];
      if (N?.lacar) {
        if (l && !(l.tipo === "embargo" && l.de !== j)) c("🤝 Diplomacia", "fim:" + k, `🕊 Encerrar ${l.tipo === "comercio" ? "comércio" : "embargo"}: ${nome}`, false, () => N.lacar(j, k, null));
        if (!l) c("🤝 Diplomacia", "com:" + k, `🚢 Propor comércio: ${nome}`, false, async () => {
          const jogo = E, sim = await N.decidir(k, `Aceitar o comércio proposto por ${JOG[j].nome}?`, terr(j).length <= terr(k).length + 4);
          if (E !== jogo) return;
          if (sim) N.lacar(j, k, "comercio"); else registrar(`🚢 ${nome} recusa o comércio.`);
        });
        if (!l || l.tipo !== "embargo") c("🤝 Diplomacia", "emb:" + k, `⛔ Embargar ${nome}`, false, () => N.lacar(j, k, "embargo"));
      }
      if (window.Aliancas) {
        if (window.aliados?.(j, k)) c("🤝 Diplomacia", "rom:" + k, `🗡 Romper o pacto: ${nome}`, false, () => window.Aliancas.trair(j, k));
        else c("🤝 Diplomacia", "ali:" + k, `🤝 Propor aliança: ${nome}`, doTurno("proposDe", j) || E.traidores?.[j] > E.turno, () => { marcar("proposDe", j); window.Aliancas.propor(k, j); });
      }
    }
    (window.Fria?.acoes || []).forEach(([texto, custo], i) => c("🤝 Diplomacia", "fria:" + i, `🕵 ${texto}`, !inim || E.acucar[j] < custo, () => window.Fria.agir(j, i, para), "escolha um alvo inimigo"));
    return g;
  }

  async function executar(j, id, de, para) {
    const item = Object.values(lista(j, de, para)).flat().find(x => x.id === id);
    if (!item || item.off) return false;
    await item.fazer();
    return true;
  }
  return { lista, executar };
})();
