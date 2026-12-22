/* Grafo do cérebro: cada bolinha é um neurônio que disparou; cada linha, uma conexão real (sinapses)
   entre dois deles. O sinal nasce nos neurônios do açúcar (esquerda) e tenta chegar à tromba (direita). */
const Grafo = (() => {
  const dica = document.createElement("div");
  dica.className = "dica"; dica.hidden = true; document.body.append(dica);

  function layout(g) {
    if (g._pos) return;
    const ult = Math.max(2, ...g.nos.map(n => n.nivel));
    const col = n => n.tipo === 2 ? 0 : n.tipo === 3 ? ult : Math.max(1, Math.min(ult - 1, ult - n.nivel));
    const colunas = {};
    for (const n of g.nos) (colunas[col(n)] ||= []).push(n);
    g._pos = {}; g._col = ult;
    for (const c in colunas) {
      colunas[c].sort((a, b) => a.t - b.t);
      colunas[c].forEach((n, k) => g._pos[n.id] = [+c / ult, (k + 1) / (colunas[c].length + 1)]);
    }
    g._no = Object.fromEntries(g.nos.map(n => [n.id, n]));
  }

  function desenhar(canvas, g, T, cor) {
    const c = canvas.getContext("2d"), w = canvas.width = canvas.clientWidth, h = canvas.height = canvas.clientHeight;
    c.clearRect(0, 0, w, h);
    if (g === false) return;
    if (!g || !g.nos.length) {
      c.fillStyle = "#9db4c0"; c.font = "13px system-ui"; c.textAlign = "center";
      c.fillText("Nenhum sinal chegou à tromba: não há caminho para mostrar.", w / 2, h / 2);
      return;
    }
    layout(g);
    const X = p => 24 + p[0] * (w - 48), Y = p => 14 + p[1] * (h - 28);
    for (const [a, b, sin, aprendida] of g.arestas) {
      const na = g._no[a], nb = g._no[b], pa = g._pos[a], pb = g._pos[b];
      if (!na || !nb) continue;
      const acesa = T >= na.t && T >= nb.t - 1;
      c.strokeStyle = aprendida ? (acesa ? "#ffd21a" : "#7a6a20") : acesa ? cor : "#2a3e4c";
      c.globalAlpha = acesa ? .85 : .5;
      c.lineWidth = .6 + Math.min(2.6, sin / 25);
      c.beginPath(); c.moveTo(X(pa), Y(pa)); c.lineTo(X(pb), Y(pb)); c.stroke();
      c.globalAlpha = 1;
      const k = (T - na.t) / 25;  // o recado viajando pela conexão
      if (k > 0 && k < 1) {
        c.fillStyle = "#fff"; c.beginPath();
        c.arc(X(pa) + (X(pb) - X(pa)) * k, Y(pa) + (Y(pb) - Y(pa)) * k, 2.5, 0, 7); c.fill();
      }
    }
    for (const n of g.nos) {
      const p = g._pos[n.id], acesa = T >= n.t, x = X(p), y = Y(p);
      const raio = n.tipo === 3 ? 10 : 3.5 + Math.min(4, Math.log2(1 + n.n));
      c.fillStyle = !acesa ? "#2a3e4c" : n.tipo === 3 ? "#ffd21a" : n.tipo === 2 ? "#33e6ff" : cor;
      c.beginPath(); c.arc(x, y, raio, 0, 7); c.fill();
      if (acesa && T - n.t < 12) {  // clarão quando acabou de disparar
        c.strokeStyle = "#fff"; c.lineWidth = 2; c.beginPath(); c.arc(x, y, raio + 3, 0, 7); c.stroke();
      }
      if (n.tipo === 3) { c.fillStyle = "#ffd21a"; c.font = "bold 11px system-ui"; c.textAlign = "right"; c.fillText("TROMBA", x - 13, y + 4); }
    }
    c.fillStyle = "#9db4c0"; c.font = "11px system-ui"; c.textAlign = "left";
    c.fillText("AÇÚCAR", 4, 11); c.textAlign = "right"; c.fillText("→ tromba", w - 4, 11);
  }

  const NT = { acetylcholine: "acetilcolina (mensageiro que costuma EXCITAR: 'dispare!')", glutamate: "glutamato (na mosca costuma inibir ou excitar, conforme o receptor)",
    gaba: "GABA (mensageiro que INIBE: 'calma, não dispare')", dopamine: "dopamina (modula: 'isto vale a pena')", serotonin: "serotonina (modula o humor do circuito)", octopamine: "octopamina (modula: 'alerta, ação!')" };
  const CLASSE = { sensory: "sensorial: sente o mundo de fora (gosto, cheiro, toque…)", central: "central: só conversa com outros neurônios, é o 'miolo' que processa",
    descending: "descendente: leva ordens do cérebro para o corpo", ascending: "ascendente: traz notícias do corpo para o cérebro", motor: "motor: manda um músculo se mexer",
    optic: "óptico: faz parte do sistema da visão", visual_projection: "projeção visual: leva o que o olho viu para o resto do cérebro", sensory_ascending: "sensorial que sobe do corpo ao cérebro",
    endocrine: "endócrino: solta hormônios", visual_centrifugal: "visual centrífugo: devolve ordens para a visão" };
  function explicar(n) {
    const papel = n.tipo === 2 ? "É um dos 20 neurônios do GOSTO DOCE: é aqui que o açúcar entra no cérebro. Nós o estimulamos com pulsos elétricos simulados."
      : n.tipo === 3 ? "É o MN9, o neurônio que manda a tromba esticar. Cada vez que dispara, a mosca estica a língua (e ganha 1 ponto na batalha)."
      : n.nivel === 1 ? "Está logo depois da entrada: recebe o sinal do doce quase direto." : "Neurônio de passagem: recebe sinais de uns, repassa a outros.";
    const sinal = n.sinal < 0 ? "Suas conexões INIBEM: quando ele dispara, ele ajuda a calar os vizinhos." : "Suas conexões EXCITAM: quando ele dispara, ele empurra os vizinhos a disparar.";
    return { titulo: n.tipo === 2 ? "Neurônio do gosto (açúcar)" : n.tipo === 3 ? "Neurônio da tromba (MN9)" : "Neurônio " + (n.nome || "sem nome"),
      linhas: [papel, CLASSE[n.classe] ? "Tipo: " + CLASSE[n.classe] + "." : null, sinal,
        NT[n.nt] ? "Mensageiro químico principal: " + NT[n.nt] + "." : null,
        n.fluxo === "afferent" ? "Fluxo: leva informação PARA o cérebro." : n.fluxo === "efferent" ? "Fluxo: leva informação PARA FORA do cérebro." : null,
        n.lado === "left" || n.lado === "right" ? "Fica no lado " + (n.lado === "left" ? "esquerdo" : "direito") + " do cérebro." : null,
        `Nesta batalha disparou ${n.n}x; o primeiro disparo foi aos ${n.t} ms. Quanto mais disparos, maior a bolinha.`,
        n.nome ? `Nome científico do tipo de célula: ${n.nome}.` : "Sem nome científico dado pelos pesquisadores." ].filter(Boolean) };
  }
  function cartao(n) {
    const c = document.getElementById("neuronio"); if (!c) return;
    const x = explicar(n);
    c.innerHTML = "";
    const h = document.createElement("b"); h.textContent = x.titulo; c.append(h);
    for (const l of x.linhas) { const p = document.createElement("div"); p.textContent = l; c.append(p); }
  }

  function ligar(canvas, pegar) {
    canvas.addEventListener("click", e => {
      const g = pegar(); if (!g || !g._pos) return;
      const r = canvas.getBoundingClientRect(), w = r.width, h = r.height;
      let melhor = null, d2 = 220;
      for (const n of g.nos) {
        const p = g._pos[n.id], dx = 24 + p[0] * (w - 48) - (e.clientX - r.left), dy = 14 + p[1] * (h - 28) - (e.clientY - r.top);
        if (dx * dx + dy * dy < d2) { d2 = dx * dx + dy * dy; melhor = n; }
      }
      if (melhor) cartao(melhor);
    });
    canvas.addEventListener("mousemove", e => {
      const g = pegar();
      if (!g || !g._pos) { dica.hidden = true; return; }
      const r = canvas.getBoundingClientRect(), w = r.width, h = r.height;
      let melhor = null, d2 = 150;
      for (const n of g.nos) {
        const p = g._pos[n.id], dx = 24 + p[0] * (w - 48) - (e.clientX - r.left), dy = 14 + p[1] * (h - 28) - (e.clientY - r.top);
        if (dx * dx + dy * dy < d2) { d2 = dx * dx + dy * dy; melhor = n; }
      }
      if (!melhor) { dica.hidden = true; return; }
      dica.hidden = false;
      dica.style.left = e.clientX + 12 + "px"; dica.style.top = e.clientY + 12 + "px";
      dica.textContent = explicar(melhor).titulo + ` · disparou ${melhor.n}x · ${melhor.sinal < 0 ? "inibe" : "excita"} · clique para entender`;
    });
    canvas.addEventListener("mouseleave", () => dica.hidden = true);
  }
  return { desenhar, ligar, explicar, cartao };
})();
