/* A cidade 3D no mesmo palco (sem iframe), a janelinha da batalha e a mosca âncora.
   Roda no escopo do motor3d + cidade.js, montado por tv.js. */
function palcoCidade(motor) {
  const el = id => document.getElementById(id);
  const sons = {};
  const tocar = n => {
    if (!el("som").checked) return;
    const a = sons[n] || (sons[n] = new Audio("tresd/sons/" + n + ".wav")); a.volume = .3; a.currentTime = 0; a.play().catch(() => {});
  };
  let pronta = false, cheia = false, olhos = false, angulo = .7, distancia = 12.5, inclinacao = .66;
  let terra = null, janelaAte = 0, raiz, ancora, palcoAncora;
  Cidade.iniciar(motor, tocar).then(r => {
    raiz = r; pronta = true;
    palcoAncora = new No();
    ancora = palcoAncora.add(Cidade.mosca(hex("#b3261e"), "ancora"));
    ancora.voando = false; ancora.pos(0, .15, 0); ancora.r[1] = .55;
    Cidade.peca(palcoAncora, "caixa", hex("#8a5a34"), [0, -.85, .5], [3.6, .7, 1.2]);
  }).catch(e => { console.warn(e); el("tvCidade").textContent = "Cidade indisponível"; });

  const meu = () => (typeof sel !== "undefined" && sel) || terr(0)[0] || Object.keys(MAPA)[0];
  function montar(t) {
    const j = E.dono[t] ?? 0;
    Cidade.montar({ cor: JOG[j].cor, estilo: ["torres", "casas", "fabricas", "mista"][j % 4], moscas: 120 + E.moscas[t] * 45,
      ruina: E.radio[t] ? .85 : Math.max(0, .45 - E.humor[t]), radioativo: E.radio[t] || 0 }, Object.keys(MAPA).indexOf(t), inimigos(t).length > 0);
    el("tvCidadeNome").textContent = `${MAPA[t].nome} · ${JOG[j].nome}`;
  }
  const cena = (tipo, outra) => Cidade.encenar(tipo, hex(JOG[E.dono[terra] ?? 0].cor), hex(outra || "#3b3b46"));
  // saída sempre à vista, por qualquer caminho que se tenha entrado na cidade (botão ou Esc)
  const voltar = document.createElement("button");
  voltar.id = "tvVoltar"; voltar.textContent = "\u2190 Voltar ao planeta"; voltar.hidden = true;
  voltar.style.cssText = "position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:60;padding:9px 18px;border:2px solid #fff;border-radius:4px;background:#1f1d1a;color:#fff;font:700 15px 'Segoe UI',system-ui;box-shadow:0 4px 16px #000a;cursor:pointer;white-space:nowrap";
  voltar.onclick = () => ver(false);
  document.body.append(voltar);
  addEventListener("keydown", e => { if (e.key === "Escape" && cheia) ver(false); });
  function ver(sim, t) {
    voltar.hidden = !sim;
    cheia = sim;
    if (sim) { terra = t || terra || meu(); janelaAte = 0; }
    el("tvCidade").textContent = sim ? "Ver o planeta" : "Ver a cidade";
    el("tvCidadeBarra").hidden = !sim;
  }
  el("tvOlhos").onclick = () => { olhos = !olhos; el("tvOlhos").textContent = olhos ? "Sair dos olhos" : "👁 Olhos de mosca"; if (olhos) cena("batalha"); };
  el("tvVerAtaque").onclick = () => cena("batalha");
  if (el("abaCidade")) el("abaCidade").onclick = () => { TVUI.gaveta(null); ver(true, meu()); };

  // a batalha aparece na cidade: em tela cheia se você já está nela, numa janelinha se está no planeta
  function levar(t, tipo, de) {
    if (!pronta || !E || (cheia && t !== terra)) return;  // cidade aberta: a escolhida fica, outra batalha não a troca
    const mudou = terra !== t; terra = t;
    if (mudou) Cidade.limparCena();
    montar(t); cena(tipo, JOG[E.dono[de]].cor);
    janelaAte = performance.now() + 9000;
  }
  const lutarAntes = lutar; lutar = (de, para) => { levar(para, "batalha", de); return lutarAntes(de, para); };
  const nukeAntes = lancarNuclear; lancarNuclear = (de, para) => { levar(para, "bomba", de); return nukeAntes(de, para); };
  const bombaAntes = bombardear; bombardear = (de, para) => { levar(para, "bombardeio", de); return bombaAntes(de, para); };

  // a cidade em tela cheia; a janelinha e a âncora são desenhadas antes no mesmo canvas e copiadas para a gaveta
  function desenharCidade(area, cam) {
    motor.dens = .022;
    motor.clima(E.radio[terra] ? "nublado" : inimigos(terra).length ? "tarde" : "dia", E.radio[terra] ? [.86, 1.05, .62] : [1, 1, 1], 1, 1);
    const t = Cidade.tremor, tr = () => (Math.random() * 2 - 1) * t, longe = distancia * Math.max(1, .7 * area[3] / area[2]);
    motor.desenhar(raiz, cam || { olho: [Math.sin(angulo) * longe + tr(), inclinacao * longe * .9 + tr(), Math.cos(angulo) * longe + tr()], alvo: [0, .6, 0] }, area, true, true);
  }
  function copiar(destino, area) {
    const g = destino.getContext("2d"), H = motor.canvas.height;
    g.drawImage(motor.canvas, area[0], H - area[1] - area[3], area[2], area[3], 0, 0, destino.width, destino.height);
  }
  function quadro(dt, w, h) {
    const img = el("tvJanelaImg"), aoVivo = !cheia && janelaAte > performance.now();
    img.hidden = !aoVivo;
    if (!pronta) return;
    const aberto = document.body.classList.contains("menu");
    if (cheia || (aoVivo && aberto)) { if (!terra) terra = meu(); if (cheia) montar(terra); Cidade.passo(dt); angulo += dt * .05; }
    if (aberto) {
      if (aoVivo) { const area = [0, 0, Math.min(w, 390), Math.min(h, 225)]; desenharCidade(area); copiar(img, area); }
      const area = [0, 0, Math.min(w, 200), Math.min(h, 170)];
      ancora.fase += dt * 5;
      for (const a of ancora.asas) a.r[2] = a.lado * (Math.sin(ancora.fase) * .08 + .12);
      ancora.r[0] = Math.sin(ancora.fase * .5) * .05;
      motor.ceu = hex("#1b2233"); motor.dens = 0; motor.sol = [.35, .7, .62]; motor.amb = [.55, .58, .68]; motor.corSol = [.7, .65, .55];
      motor.desenhar(palcoAncora, { olho: [.5, .75, 3.4], alvo: [0, 0, 0], fov: .75 }, area, false, false);
      copiar(el("tvAncoraImg"), area);
    }
    if (cheia) desenharCidade([0, 0, w, h], olhos && Cidade.olhos());
  }
  return { quadro, alternarCidade: () => ver(!cheia), ver,
    get cidade() { return cheia; },
    girar(dx, dy) { angulo -= dx * .008; inclinacao = Math.max(.15, Math.min(1.8, inclinacao + dy * .006)); },
    zoom(d) { distancia = Math.max(4, Math.min(24, distancia + d)); } };
}
