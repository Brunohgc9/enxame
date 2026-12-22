/* Vida e cativeiro: as moscas se reproduzem (ovo → larva → adulta) e as derrotadas podem ser feitas
   prisioneiras de guerra: trocadas, libertadas, postas a trabalhar, fugidas ou mortas. Regra do jogo. */
(() => {
  const PUPAR = 2;          // turnos entre a postura e a mosca adulta
  const MAXIMO = 30;        // moscas que um território sustenta
  const estado = () => E.vida || (E.vida = { ninhadas: {}, presas: [[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]], nascidas: [0,0,0,0], capturas: [0,0,0,0] });
  const ligado = () => $("nascimentos").checked;
  const vivos = j => terr(j).length > 0;
  const aoAcaso = l => l[Math.floor(Math.random() * l.length)];

  /* ---------- reprodução ---------- */
  function ninhadas(j) {
    const v = estado();
    let nasceram = 0;
    for (const t of terr(j)) {
      if (E.radio[t] || E.gas[t] > 0) { if (v.ninhadas[t]) delete v.ninhadas[t]; continue; }  // nada choca em terra envenenada
      const n = v.ninhadas[t];
      if (n && E.turno >= n.pronta) {
        const vivas = Math.max(0, Math.min(n.ovos, MAXIMO - E.moscas[t]));
        E.moscas[t] += vivas; nasceram += vivas; delete v.ninhadas[t];
      } else if (!n && E.moscas[t] >= 2 && E.moscas[t] < MAXIMO && Math.random() < .25 * E.humor[t]) {
        v.ninhadas[t] = { ovos: E.moscas[t] >= 8 ? 2 : 1, pronta: E.turno + PUPAR };
      }
    }
    if (nasceram) { v.nascidas[j] += nasceram; registrar(`🥚 ${JOG[j].nome}: ${nasceram} mosca(s) nova(s) saem das larvas.`); }
  }

  /* ---------- prisioneiras ---------- */
  function trabalho(j) {
    const v = estado();
    let renda = 0;
    for (let de = 0; de < 4; de++) {
      const n = v.presas[j][de];
      if (!n) continue;
      renda += Math.floor(n / 3);
      if (Math.random() < .12 && vivos(de)) {  // fuga
        v.presas[j][de]--;
        const casa = aoAcaso(terr(de)); E.moscas[casa]++; mudarHumor(casa, .05);
        registrar(`🏃 Uma prisioneira da ${JOG[de].nome} foge da ${JOG[j].nome} e volta para ${MAPA[casa].nome}.`);
      }
    }
    if (renda) E.acucar[j] += renda;
  }
  function destino(j) {
    const v = estado(), tipo = E.arsenal?.gov?.[j]?.tipo || "moderado";
    const meu = gente(j) ? (j === 0 ? $("politicaPresas").value : E.presasDe?.[j] || "trocar") : null;
    for (let de = 0; de < 4; de++) {
      const n = v.presas[j][de];
      if (!n || de === j) continue;
      // troca: cada lado tem prisioneiras do outro
      const deles = v.presas[de][j];
      if (deles && vivos(de) && meu !== "manter" && tipo !== "extremo" && Math.random() < .35) {
        const k = Math.min(n, deles);
        v.presas[j][de] -= k; v.presas[de][j] -= k;
        E.moscas[aoAcaso(terr(de))] += k; E.moscas[aoAcaso(terr(j))] += k;
        registrar(`🤝 ${JOG[j].nome} e ${JOG[de].nome} trocam ${k} prisioneira(s) de cada lado.`);
        continue;
      }
      const soltar = meu ? meu === "libertar" : tipo === "moderado" && Math.random() < .2;
      if (soltar && vivos(de)) {
        v.presas[j][de] = 0; E.moscas[aoAcaso(terr(de))] += n; proprias(j).forEach(t => mudarHumor(t, .03));
        registrar(`🕊 ${JOG[j].nome} liberta ${n} prisioneira(s) da ${JOG[de].nome}.`);
      } else if (!meu && tipo === "extremo" && $("crimesLigado")?.checked && n >= 3 && Math.random() < .3 && proprias(j)[0]) {
        v.presas[j][de] = 0; window.Crimes?.anotar(j, "execucao", proprias(j)[0]);
        registrar(`⚰ ${n} prisioneira(s) da ${JOG[de].nome} não voltam para casa.`);
      }
    }
  }

  const lutarAntes = lutar;
  lutar = async (de, para) => {
    if (!de || !para || E.moscas[de] < 2 || E.dono[de] === E.dono[para]) return lutarAntes(de, para);
    const j = E.dono[de], vitima = E.dono[para], minha = partida;
    const na = E.moscas[de], nd = E.moscas[para];
    const r = await lutarAntes(de, para);
    if (minha !== partida) return r;
    const caiu = E.dono[para] !== vitima;
    const perdidasD = caiu ? nd : nd - E.moscas[para], perdidasA = caiu ? 0 : na - E.moscas[de];
    const [quem, de_quem, baixas] = perdidasD > perdidasA ? [j, vitima, perdidasD] : [vitima, j, perdidasA];
    // parte das derrotadas se rende em vez de morrer
    const presas = Math.floor(Math.max(0, baixas) * .4 + Math.random() * .6);
    if (presas && quem !== de_quem) {
      const v = estado();
      v.presas[quem][de_quem] += presas; v.capturas[quem] += presas;
      registrar(`⛓ ${JOG[quem].nome} captura ${presas} prisioneira(s) da ${JOG[de_quem].nome}.`);
    }
    if (caiu) {
      const v = estado();
      delete v.ninhadas[para];
      // quem toma a cidade solta as compatriotas que estavam presas lá
      const libertas = v.presas[vitima][j];
      if (libertas) { v.presas[vitima][j] = 0; E.moscas[para] += libertas; registrar(`🎉 ${libertas} prisioneira(s) da ${JOG[j].nome} são resgatadas em ${MAPA[para].nome}.`); }
    }
    desenhar();
    return r;
  };

  const turnoAntes = inicioDeTurno;
  inicioDeTurno = j => {
    turnoAntes(j);
    if (E.fim !== null || !vivos(j)) return;
    if (ligado()) ninhadas(j);
    trabalho(j); destino(j);
  };

  /* ---------- tela ---------- */
  const secao = document.createElement("section");
  secao.innerHTML = `<h2>🥚 Vida e prisioneiras</h2>
    <label><input type="checkbox" id="nascimentos" checked> As moscas se reproduzem</label>
    <label>Suas prisioneiras: <select id="politicaPresas"><option value="trocar" selected>trocar quando der</option><option value="manter">manter trabalhando</option><option value="libertar">libertar</option></select></label>
    <div id="placarVida" style="font-size:12px"></div>`;
  const dir = document.querySelector(".dir");
  dir.insertBefore(secao, dir.children[3]);

  const desenharAntes = desenhar;
  desenhar = () => {
    desenharAntes();
    const v = estado(), caixa = $("placarVida");
    caixa.textContent = "";
    for (let j = 0; j < 4; j++) {
      const ovos = terr(j).reduce((s, t) => s + (v.ninhadas[t]?.ovos || 0), 0), presas = v.presas[j].reduce((a, b) => a + b, 0);
      if (!vivos(j) && !presas) continue;
      const d = document.createElement("div");
      d.style.color = JOG[j].cor;
      d.textContent = `${JOG[j].nome}: 🥚 ${ovos} a caminho · ${v.nascidas[j]} nascidas · ⛓ ${presas} presas`;
      caixa.append(d);
    }
  };

  window.Vida = { ninhadas, destino, estado };
  if (E) desenhar();
})();
