/* Laboratório: silenciar neurônios e medir o efeito no neurônio da tromba. */
(() => {
  const $ = id => document.getElementById(id);
  const chave = new URLSearchParams(location.search).get("chave") || sessionStorage.getItem("chaveEnxame") || "";
  const calados = new Map();  // número do neurônio -> nome
  let basal = null;

  $("hz").oninput = () => { $("hzv").textContent = $("hz").value + " Hz"; basal = null; };
  $("hzv").textContent = $("hz").value + " Hz";

  async function medir(calar) {
    const r = await fetch("/laboratorio", { method: "POST", headers: { "X-Chave": chave },
      body: JSON.stringify({ hz: +$("hz").value, calar, vezes: 12 }) });
    const j = await r.json();
    if (!r.ok || j.erro) throw new Error(j.erro || "erro " + r.status);
    return j;
  }
  const media = l => l.reduce((a, b) => a + b, 0) / l.length;

  function linha(rotulo, r) {
    const d = document.createElement("div"); d.className = "res";
    const b = document.createElement("b"); b.textContent = rotulo;
    const barra = document.createElement("div"); barra.className = "b"; barra.style.width = Math.min(60, media(r.mn9) * 1.5) + "%";
    d.append(b, barra, `${media(r.mn9).toFixed(1)} disparos (de ${Math.min(...r.mn9)} a ${Math.max(...r.mn9)})`);
    d.title = r.mn9.join(", ");
    if ($("resultados").firstChild?.nodeType === 3) $("resultados").textContent = "";
    $("resultados").append(d);
  }

  function escolhas(g) {
    const c = $("lista"); c.textContent = "";
    const nos = (g?.nos || []).filter(n => n.tipo === 0).sort((a, b) => a.nivel - b.nivel || b.n - a.n).slice(0, 36);
    if (!nos.length) { c.textContent = "O sinal não chegou à tromba. Aumente o açúcar e meça de novo."; return; }
    for (const n of nos) {
      const b = document.createElement("button");
      const nome = n.nome || "neurônio " + n.id;
      b.textContent = `${n.nivel} · ${n.sinal > 0 ? "+" : "−"} ${nome}`;
      b.title = `${n.classe || ""} ${n.nt || ""} · disparou ${n.n} vezes`;
      b.setAttribute("aria-pressed", calados.has(n.id));
      b.onclick = () => {
        if (calados.has(n.id)) calados.delete(n.id); else calados.set(n.id, nome);
        b.setAttribute("aria-pressed", calados.has(n.id));
        $("testar").disabled = !calados.size;
      };
      c.append(b);
    }
  }

  async function ocupado(botao, f) {
    const texto = botao.textContent;
    $("medir").disabled = $("testar").disabled = true; botao.textContent = "Simulando…";
    try { await f(); }
    catch (e) { $("conclusao").firstChild.textContent = "Não deu: " + e.message; }
    botao.textContent = texto; $("medir").disabled = false; $("testar").disabled = !calados.size;
  }

  $("medir").onclick = () => ocupado($("medir"), async () => {
    basal = await medir([]);
    linha(`Normal, ${$("hz").value} Hz`, basal);
    escolhas(basal.grafo);
    $("conclusao").firstChild.textContent = "";
  });
  $("testar").onclick = () => ocupado($("testar"), async () => {
    if (!basal) { basal = await medir([]); linha(`Normal, ${$("hz").value} Hz`, basal); }
    const r = await medir([...calados.keys()]);
    linha(`Sem ${calados.size} neurônio(s)`, r);
    const antes = media(basal.mn9), depois = media(r.mn9), v = antes ? (depois - antes) / antes * 100 : 0;
    const nomes = [...calados.values()].join(", ");
    $("conclusao").firstChild.textContent = Math.abs(v) < 20 ? `Calar ${nomes} mudou pouco: o cérebro achou outro caminho, ou eles não importam para isto.`
      : v < 0 ? `Calar ${nomes} reduziu a vontade de comer em ${Math.round(-v)}%. Eles ajudam a levar o sinal até a tromba.`
        : `Calar ${nomes} aumentou a vontade de comer em ${Math.round(v)}%. Eles funcionavam como freio.`;
  });
  $("limpar").onclick = () => {
    calados.clear(); $("testar").disabled = true;
    for (const b of $("lista").querySelectorAll("button")) b.setAttribute("aria-pressed", false);
  };
})();
