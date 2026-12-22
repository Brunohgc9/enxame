/* O seletor de velocidade também acelera os cérebros: menos milissegundos simulados por mosca e, no fim da escala,
   batalhas menores (cabem de uma vez nos 5 cérebros do Kaggle). Mais rápido = resultado mais sorteado. */
(() => {
  const MODOS = {
    1:  { dur: "200", tamanho: null, texto: "cérebro completo (200 ms)" },
    2:  { dur: "200", tamanho: null, texto: "cérebro completo (200 ms)" },
    4:  { dur: "100", tamanho: null, texto: "cérebro 100 ms" },
    8:  { dur: "100", tamanho: "classica", texto: "cérebro 100 ms, 3 contra 2" },
    16: { dur: "100", tamanho: "classica", texto: "cérebro 100 ms, 3 contra 2" },
  };
  for (const o of $("vel").options) if (MODOS[o.value]) o.text = `${o.value}× · ${MODOS[o.value].texto}`;
  const nota = document.createElement("span");
  nota.id = "ritmo"; nota.style.cssText = "font-size:12px;opacity:.75";
  $("vel").closest("label").after(nota);
  let tamanhoEscolhido = $("tamanho").value;
  $("tamanho").addEventListener("change", () => { tamanhoEscolhido = $("tamanho").value; });
  function aplicar() {
    const m = MODOS[$("vel").value];
    if (!m) return;
    if (window.MotorRapido) {  // o cérebro já é rápido: nenhuma velocidade precisa encurtar a simulação
      $("duracao").value = "200";
      $("tamanho").value = tamanhoEscolhido;
      return;
    }
    $("duracao").value = m.dur;
    $("tamanho").value = (tamanhoEscolhido === "horda" ? null : m.tamanho) || tamanhoEscolhido;
  }
  $("vel").addEventListener("change", () => { aplicar(); registrar(`Velocidade ${$("vel").value}×: ${MODOS[$("vel").value]?.texto || "só as animações"}.`); });
  aplicar();
  addEventListener("motorrapido", () => {
    for (const o of $("vel").options) if (MODOS[o.value]) o.text = `${o.value}× · cérebro completo`;
    tamanhoEscolhido = $("tamanho").value;
    aplicar();
  });

  /* mostra quanto a última batalha levou de verdade */
  const disparosAntes = disparos;
  disparos = async (...a) => {
    const t0 = performance.now(), r = await disparosAntes(...a);
    if (r.real) nota.textContent = `cérebros: ${((performance.now() - t0) / 1000).toFixed(1)} s na última batalha`;
    return r;
  };
})();
