/* Zoom e arrasto no mapa: roda do mouse, botões + − ⤢. Um clique sem arrastar continua valendo. */
(() => {
  const svg = document.getElementById("mapa"), L = 1440, A = 572, MAX = 6;
  let x = 0, y = 0, z = 1, inicio = null, arrastou = false;

  function aplicar() {
    const w = L / z, h = A / z;
    x = Math.max(0, Math.min(L - w, x)); y = Math.max(0, Math.min(A - h, y));
    svg.setAttribute("viewBox", `${x} ${y} ${w} ${h}`);
    svg.style.cursor = z > 1 ? "grab" : "";
  }
  /* aproxima mantendo parado o ponto (fx, fy), em frações da largura e altura da tela */
  function zoom(fator, fx = .5, fy = .5) {
    const antes = z; z = Math.max(1, Math.min(MAX, z * fator));
    x += fx * L * (1 / antes - 1 / z); y += fy * A * (1 / antes - 1 / z);
    aplicar();
  }
  svg.addEventListener("wheel", e => {
    e.preventDefault();
    const r = svg.getBoundingClientRect();
    zoom(e.deltaY < 0 ? 1.25 : .8, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  }, { passive: false });
  svg.addEventListener("pointerdown", e => { inicio = [e.clientX, e.clientY, x, y]; arrastou = false; });
  addEventListener("pointermove", e => {
    if (!inicio) return;
    const dx = e.clientX - inicio[0], dy = e.clientY - inicio[1];
    if (Math.hypot(dx, dy) > 6) arrastou = true;
    if (!arrastou) return;
    const r = svg.getBoundingClientRect();
    x = inicio[2] - dx * (L / z) / r.width; y = inicio[3] - dy * (A / z) / r.height;
    aplicar();
  });
  addEventListener("pointerup", () => inicio = null);
  svg.addEventListener("click", e => { if (arrastou) { e.stopPropagation(); arrastou = false; } }, true);

  const barra = document.createElement("div");
  barra.style.cssText = "position:absolute;top:8px;right:8px;display:flex;gap:4px";
  for (const [texto, dica, acao] of [["+", "Aproximar", () => zoom(1.4)], ["−", "Afastar", () => zoom(1 / 1.4)],
                                     ["⤢", "Ver o mapa todo", () => { z = 1; aplicar(); }]]) {
    const b = document.createElement("button");
    b.textContent = texto; b.title = dica; b.style.cssText = "margin:0;width:34px;font-size:17px;padding:4px";
    b.addEventListener("click", acao); barra.append(b);
  }
  svg.parentNode.append(barra);
})();
