// A janela da cidade em 3D: recebe do jogo qual território mostrar e o que está acontecendo nele.
"use strict";
(async () => {
  const tela = document.getElementById("cena"), nome = document.getElementById("nome");
  const sons = {};
  const tocar = n => { const a = sons[n] || (sons[n] = new Audio("sons/" + n + ".wav")); a.volume = .3; a.currentTime = 0; a.play().catch(() => {}); };
  let motor, raiz, atual = null, olhos = false, angulo = .7, distancia = 12.5, inclinacao = .66, arrasto = null;
  try { motor = new Motor(tela); raiz = await Cidade.iniciar(motor, tocar); }
  catch (e) { nome.textContent = "Não consegui abrir o 3D: " + e.message; return; }
  const mostrar = () => { Cidade.montar(atual.pais, atual.indice, atual.guerra); nome.textContent = atual.nome; };
  const cena = (tipo, outra) => Cidade.encenar(tipo, hex(atual.pais.cor), hex(outra || "#3b3b46"));
  addEventListener("message", e => {
    if (e.origin !== location.origin) return;
    const d = e.data;
    if (d.tipo === "cidade") { const mudou = atual?.indice !== d.indice; atual = d; if (mudou) Cidade.limparCena(); mostrar(); }
    else if (d.tipo === "cena" && atual) cena(d.cena, d.outra);
  });
  document.getElementById("fechar").onclick = () => parent.postMessage({ tipo: "fechar" }, location.origin);
  document.getElementById("atacar").onclick = () => atual && cena("batalha", "#3b3b46");
  document.getElementById("olhos").onclick = e => {
    olhos = !olhos;
    e.target.textContent = olhos ? "Sair dos olhos" : "👁 Olhos de mosca";
    if (olhos && atual) cena("batalha", "#3b3b46");
  };
  tela.onpointerdown = e => { arrasto = [e.clientX, e.clientY]; tela.setPointerCapture(e.pointerId); };
  tela.onpointerup = () => { arrasto = null; };
  tela.onpointermove = e => {
    if (!arrasto) return;
    angulo -= (e.clientX - arrasto[0]) * .008;
    inclinacao = Math.max(.15, Math.min(1.8, inclinacao + (e.clientY - arrasto[1]) * .006));
    arrasto = [e.clientX, e.clientY];
  };
  tela.addEventListener("wheel", e => { e.preventDefault(); distancia = Math.max(4, Math.min(24, distancia + Math.sign(e.deltaY))); }, { passive: false });
  let antes = performance.now();
  function quadro(agora) {
    requestAnimationFrame(quadro);
    if (agora - antes < 31 || !tela.clientWidth) return;
    const dt = Math.min(.1, (agora - antes) / 1000);
    antes = agora;
    Cidade.passo(dt);
    angulo += dt * .05;
    if (atual) motor.clima(atual.pais.radioativo ? "nublado" : atual.guerra ? "tarde" : "dia", atual.pais.radioativo ? [.86, 1.05, .62] : [1, 1, 1], 1, dt);
    const r = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(tela.clientWidth * r), h = Math.round(tela.clientHeight * r);
    if (tela.width !== w || tela.height !== h) { tela.width = w; tela.height = h; }
    const t = Cidade.tremor, tr = () => (Math.random() * 2 - 1) * t, longe = distancia * Math.max(1, .7 * h / w);
    const cam = (olhos && Cidade.olhos()) || { olho: [Math.sin(angulo) * longe + tr(), inclinacao * longe * .9 + tr(), Math.cos(angulo) * longe + tr()], alvo: [0, .6, 0] };
    motor.desenhar(raiz, cam, [0, 0, w, h], true, true);
  }
  requestAnimationFrame(quadro);
  parent.postMessage({ tipo: "pronta" }, location.origin);
})();
