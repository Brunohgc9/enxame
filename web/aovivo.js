/* Painel "cérebro ao vivo": cada pedaço que chega do simulador aparece na hora, mosca por mosca.
   O placar da batalha é a contagem dos disparos do neurônio da tromba que se vê aqui. */
window.Monitor = (() => {
  const LARG = 160, ALT = 46;
  const estilo = document.createElement("style");
  estilo.textContent = `
    #vivo{position:sticky;bottom:0;z-index:15;background:#08131cf5;border:1px solid #27506a;border-radius:8px 8px 0 0;padding:6px 10px;margin-top:8px;box-shadow:0 -6px 18px #0009}
    #vivo h3{margin:0;font-size:13px;display:flex;justify-content:space-between;gap:8px;align-items:center}
    #vivo h3 button{margin:0;padding:2px 8px;font-size:11px}
    #vivoEstado{font-size:12px;margin:3px 0}
    #vivoEstado.sem{background:#5a1f1f;border-radius:5px;padding:5px 8px;font-weight:700}
    #vivoMoscas{display:flex;gap:5px;overflow-x:auto}
    .vm{background:#0f212e;border-radius:6px;padding:3px 5px;border-top:3px solid #555;flex:1 0 104px;max-width:180px}
    .vm b{font-size:11px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .vm canvas{width:100%;height:${ALT}px;display:block;background:#050c12;border-radius:4px;margin:2px 0}
    .vm .pe{display:flex;justify-content:space-between;font-size:10px;opacity:.85;align-items:baseline}
    .vm .pe strong{font-size:16px;color:#ffd21a;line-height:1}
    .vm.tiro{box-shadow:0 0 10px #ffd21a}
    #vivoSoma{display:flex;gap:10px;font-size:17px;font-weight:800;margin-left:auto}
    #vivo .pe span:first-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:62px}
    #vivo.fechado #vivoMoscas,#vivo.fechado #vivoEstado{display:none}`;
  document.head.append(estilo);

  const caixa = document.createElement("div");
  caixa.id = "vivo";
  caixa.title = "Cada ponto é um neurônio disparando (azul: os que provam o açúcar; amarelo: o da tromba). O jogo só escolhe a força do açúcar (humor, terreno, poderes); quantas vezes a tromba estica quem responde é o cérebro, e a maior soma vence.";
  caixa.innerHTML = `<h3><span>🧠 Cérebro ao vivo</span><span id="vivoSoma"></span><button class="sec" id="vivoDobrar">encolher</button></h3>
    <div id="vivoEstado">Faça uma batalha: os neurônios de cada mosca aparecem aqui enquanto são simulados.</div>
    <div id="vivoMoscas"></div>`;
  document.querySelector(".esq").append(caixa);
  const $ = id => document.getElementById(id);
  $("vivoDobrar").onclick = () => { caixa.classList.toggle("fechado"); $("vivoDobrar").textContent = caixa.classList.contains("fechado") ? "abrir" : "encolher"; };

  let moscas = [], a = 0, ouvintes = [];
  const emitir = (tipo, dado) => [...ouvintes, window.Visao?.aoVivo, window.Globo?.aoVivo].forEach(f => { try { f?.(tipo, dado); } catch (e) { console.warn(e); } });
  const titulo = t => $("vivoEstado").textContent = t;

  function inicio(rotulos, hzs) {
    const caixas = $("vivoMoscas"); caixas.textContent = "";
    a = rotulos.filter(r => / · atacante /.test(r.titulo)).length;
    moscas = rotulos.map((r, k) => {
      const el = document.createElement("div");
      el.className = "vm"; el.style.borderTopColor = r.cor;
      el.innerHTML = `<b></b><canvas width="${LARG}" height="${ALT}"></canvas><div class="pe"><span>na fila</span><span>tromba <strong>0</strong></span></div>`;
      el.querySelector("b").textContent = `${r.titulo.split(" · ")[1]} · ${Math.round(hzs[k])} Hz`;
      el.querySelector("b").title = `${r.titulo}, ${r.sub} · açúcar ${Math.round(hzs[k])} Hz`;
      caixas.append(el);
      const c = el.querySelector("canvas");
      return { el, g: c.getContext("2d"), estado: el.querySelector(".pe span"), conta: el.querySelector("strong"), cor: r.cor, n: 0, total: 0, atacante: k < a };
    });
    $("vivoEstado").className = "";
    titulo(`Simulando agora: ${a} atacantes × ${rotulos.length - a} defensoras, um cérebro de 138.639 neurônios para cada.`);
    somar();
    emitir("inicio", { a, total: rotulos.length });
  }

  function somar() {
    const s = $("vivoSoma"); s.textContent = "";
    if (!moscas.length) return;
    const x = moscas.filter(m => m.atacante).reduce((t, m) => t + m.n, 0), y = moscas.filter(m => !m.atacante).reduce((t, m) => t + m.n, 0);
    for (const [texto, cor] of [[`ataque ${x}`, moscas[0].cor], ["×", "#fff"], [`${y} defesa`, moscas[moscas.length - 1].cor]]) {
      const e = document.createElement("span"); e.textContent = texto; e.style.color = cor; s.append(e);
    }
  }

  /* um trecho de 25 ms simulados de uma mosca acabou de chegar */
  function pedaco(k, t, i, agora, dur) {
    const m = moscas[k], N = window.NEURO;
    if (!m) return;
    const g = m.g, px = v => v / dur * LARG;
    let disparos = 0;
    for (let s = 0; s < t.length; s++) {
      const n = i[s], tipo = N ? N.tipo[n] : 0;
      if (tipo === 3) { disparos++; g.fillStyle = "#ffd21a"; g.fillRect(px(t[s]) - 1, 0, 2.5, ALT); continue; }
      if (tipo === 2) { g.fillStyle = "#33e6ff"; g.fillRect(px(t[s]), ALT - 16 + (n * 7919 % 14), 1.6, 1.6); }
      else { g.fillStyle = m.cor; g.fillRect(px(t[s]), (n * 7919 % (ALT - 20)) + 1, 1.3, 1.3); }
    }
    m.total += t.length; m.n += disparos; m.conta.textContent = m.n;
    m.estado.textContent = `${Math.round(agora)}/${dur} ms`;
    if (disparos) { m.el.classList.add("tiro"); setTimeout(() => m.el.classList.remove("tiro"), 260); somar(); }
    emitir("pedaco", { k, disparos, ativos: t.length });
  }
  function pronta(k, mn9) {
    const m = moscas[k];
    if (!m) return;
    m.n = mn9; m.conta.textContent = mn9; m.estado.textContent = `pronta`; somar();
  }
  function fim(r) {
    titulo(`Resultado: ${r.a} × ${r.d} esticadas de tromba. ${r.a > r.d ? "O ataque vence." : "A defesa vence."} Esse número saiu da simulação acima.`);
    emitir("fim", r);
  }
  /* batalha em que o cérebro não rodou (ou rodou sem transmitir): deixar isso bem visível */
  function semTransmissao(r) {
    moscas = []; $("vivoMoscas").textContent = ""; $("vivoSoma").textContent = "";
    $("vivoEstado").className = r.real ? "" : "sem";
    titulo(r.real ? `O cérebro simulou esta batalha sem transmitir: ${r.a} × ${r.d}. Marque "mostrar o cérebro ao vivo" nas configurações para ver.`
      : `⚠ Esta batalha NÃO usou o cérebro: o placar ${r.a} × ${r.d} foi sorteado de medições antigas. Em Configurações, escolha "todas as batalhas".`);
  }

  const antes = disparos;
  disparos = async (...args) => {
    const r = await antes(...args);
    if (!r.vivo) semTransmissao(r);
    return r;
  };

  return { inicio, pedaco, pronta, fim, ouvir: f => ouvintes.push(f) };
})();
