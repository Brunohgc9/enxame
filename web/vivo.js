/* Mundo vivo: mais acontecimentos, o preço do néctar e o passar dos anos. Regra do jogo. */
(() => {
  const ENXAMES = () => [0, 1, 2].filter(j => terr(j).length);
  const algum = () => sorteio(Object.keys(MAPA));
  const humor = (lista, d) => lista.forEach(t => mudarHumor(t, d));
  const perder = (t, n) => { E.moscas[t] = Math.max(1, E.moscas[t] - n); };
  const maior = () => ENXAMES().sort((a, b) => terr(b).length - terr(a).length)[0];
  const menor = () => ENXAMES().sort((a, b) => terr(a).length - terr(b).length)[0];
  const pagar = (j, n) => { E.acucar[j] = Math.max(0, E.acucar[j] - n); };

  window.Mundo.EVENTOS.push(
    () => { const t = algum(); [t, ...viz[t]].forEach(z => { perder(z, 1); mudarHumor(z, -.05); }); return ["🧴 Nuvem de inseticida", `A Gigante Humana borrifa ${MAPA[t].nome} e os arredores.`]; },
    () => { const t = algum(); perder(t, 4); return ["🕷 A aranha voltou", `Uma teia enorme fecha a estrada de ${MAPA[t].nome}.`]; },
    () => { const j = maior(); pagar(j, 6); humor(terr(j), -.05); return ["🧾 Escândalo no favo", `Ministras das ${JOG[j].nome} escondiam açúcar. O povo cobra.`]; },
    () => { const j = menor(); E.acucar[j] += 8; humor(terr(j), .06); return ["🤝 Ajuda internacional", `O mundo socorre as ${JOG[j].nome}, o enxame mais apertado.`]; },
    () => { ENXAMES().forEach(j => { pagar(j, 2); humor(terr(j), -.03); }); return ["🚢 Rotas bloqueadas", "As folhas-barco param: o néctar encarece no mundo todo."]; },
    () => { const c = sorteio(Object.keys(CONT)), z = Object.keys(MAPA).filter(t => MAPA[t].cont === c); z.forEach(t => perder(t, 1)); return ["🔥 Onda de calor", `Larvas e adultas sofrem em ${CONT[c][0]}.`]; },
    () => { const t = algum(); E.oper[t] += 2; mudarHumor(t, .1); return ["🌸 Florada histórica", `${MAPA[t].nome} amanhece coberta de flores: +2 operárias.`]; },
    () => { ENXAMES().forEach(j => { E.ciencia = E.ciencia || [0, 0, 0, 0]; E.ciencia[j] += 3; }); return ["🔬 Congresso das Larvas Sábias", "Cientistas dos três enxames trocam descobertas: +3 de ciência."]; },
    () => { const t = algum(); perder(t, 2); viz[t].forEach(v => mudarHumor(v, -.06)); return ["💣 Atentado", `Uma explosão em ${MAPA[t].nome} assusta os vizinhos.`]; },
    () => { ENXAMES().forEach(j => humor(terr(j), -.04)); return ["📡 Guerra de boatos", "Correntes falsas circulam e ninguém sabe em quem confiar."]; },
    () => { const t = algum(); mudarHumor(t, -.3); return ["🪧 Praça lotada", `Protestos tomam ${MAPA[t].nome}. Se o humor não subir, vem guerra civil.`]; },
    () => { const j = sorteio(ENXAMES()); E.moscas[sorteio(terr(j))] += 5; return ["⚓ Frota de voluntárias", `Cinco voadoras estrangeiras se alistam com as ${JOG[j].nome}.`]; },
  );

  /* o preço do néctar sobe e desce com a guerra: mexe no que todos arrecadam */
  const preco = () => E.preco || (E.preco = { valor: 100, hist: [100], mortas: 0 });
  const total = () => Object.values(E.moscas).reduce((a, b) => a + b, 0);
  function mercado() {
    const p = preco(), agora = total(), queda = Math.max(0, p.mortas - agora);
    p.mortas = agora;
    p.valor = Math.round(Math.max(60, Math.min(180, p.valor + Math.min(20, queda) + (E.inverno > 0 ? 10 : 0) + Math.random() * 10 - 5 - (p.valor - 100) * .12)));
    p.hist.push(p.valor); if (p.hist.length > 60) p.hist.shift();
  }
  const rendaAntes = window.extraRenda;
  window.extraRenda = j => (rendaAntes?.(j) || 0) + (E.preco?.valor >= 130 ? -2 : E.preco && E.preco.valor <= 85 ? 2 : 0);

  const secao = document.createElement("section");
  secao.innerHTML = `<h2>📈 Preço do néctar</h2><div id="precoTexto" style="font-size:12px"></div><svg id="precoGrafico" viewBox="0 0 200 40" style="width:100%;height:40px" preserveAspectRatio="none"><polyline fill="none" stroke="#e0a020" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`;
  const dir = document.querySelector(".dir");
  dir.insertBefore(secao, dir.children[3] || null);

  const turnoAntes = inicioDeTurno;
  inicioDeTurno = j => { turnoAntes(j); if (j === 0 && E && E.fim === null) mercado(); };
  const desenharAntes = desenhar;
  desenhar = () => {
    desenharAntes();
    if (!E) return;
    const p = preco();
    $("precoTexto").textContent = `${p.valor} ${p.valor >= 130 ? "— caro: todos arrecadam 2 a menos" : p.valor <= 85 ? "— barato: todos arrecadam 2 a mais" : "— estável"}. Guerra com muitas mortes encarece.`;
    secao.querySelector("polyline").setAttribute("points", p.hist.map((v, k) => `${k * 200 / Math.max(1, p.hist.length - 1)},${40 - (v - 60) / 120 * 38}`).join(" "));
  };
})();
