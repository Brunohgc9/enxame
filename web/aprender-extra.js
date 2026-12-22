// Brinquedo da regra de aprendizado do jogo e teste do que foi lido.
"use strict";
(() => {
  const $ = id => document.getElementById(id);
  // 24 ligações; as marcadas estavam no caminho do sinal. +5% por recompensa, teto 1,5x (mesmos números do jogo)
  const ligacoes = Array.from({ length: 24 }, (_, i) => ({ usada: i % 3 === 0 || i % 7 === 0, peso: 1 }));
  function pintar() {
    const b = $("brinquedo");
    b.textContent = "";
    b.style.cssText = "display:grid;grid-template-columns:repeat(8,1fr);gap:4px;margin:12px 0";
    for (const l of ligacoes) {
      const d = document.createElement("div");
      d.textContent = l.peso.toFixed(2).replace(".", ",") + "×";
      d.style.cssText = `padding:8px 0;text-align:center;font-size:13px;background:rgba(217,151,28,${(l.peso - 1) * 1.6 + .08});border:2px solid ${l.usada ? "#b3261e" : "transparent"}`;
      b.append(d);
    }
  }
  $("premio").onclick = () => { for (const l of ligacoes) if (l.usada) l.peso = Math.min(1.5, l.peso + .05); pintar(); };
  $("zerar").onclick = () => { for (const l of ligacoes) l.peso = 1; pintar(); };
  pintar();

  // [pergunta, opções, índice da certa, porquê]
  const perguntas = [
    ["Como um neurônio avisa que o estímulo é mais forte?", ["Com um disparo mais alto", "Disparando mais vezes por segundo", "Mudando de neurotransmissor"], 1, "O disparo é tudo ou nada; a força vai na frequência."],
    ["O que mantém a diferença de sódio e potássio entre dentro e fora?", ["A bomba de sódio e potássio", "O DNA", "A fenda sináptica"], 0, "Ela gasta ATP para manter os íons separados."],
    ["O que o conectoma NÃO informa?", ["Quem se liga a quem", "Quantas sinapses há entre dois neurônios", "O que a mosca aprendeu depois de mapeada"], 2, "Ele é um retrato de um único cérebro, num único momento."],
    ["Onde fica a memória de cheiros da mosca?", ["Nos lobos ópticos", "No corpo cogumelo", "Na tromba"], 1, "Células de Kenyon, neurônios de saída e dopamina."],
    ["Na mosca real, o aprendizado no corpo cogumelo costuma…", ["enfraquecer sinapses", "criar neurônios novos", "apagar o conectoma"], 0, "O jogo, ao contrário, fortalece: é uma simplificação."],
    ["O que o jogo pergunta ao cérebro?", ["Estratégia militar", "Quanto açúcar há em cada opção", "O nome do país"], 1, "A mosca só prova as doses; a guerra é tradução nossa."],
  ];
  let certas = 0, feitas = 0;
  perguntas.forEach(([p, ops, certa, porque], n) => {
    const caixa = document.createElement("div"), titulo = document.createElement("h3"), botoes = document.createElement("div"), resposta = document.createElement("p");
    titulo.textContent = `${n + 1}. ${p}`;
    botoes.className = "controles";
    ops.forEach((texto, i) => {
      const b = document.createElement("button");
      b.textContent = texto;
      b.onclick = () => {
        [...botoes.children].forEach((x, k) => { x.disabled = true; x.style.opacity = k === certa ? 1 : .4; });
        resposta.textContent = `${i === certa ? "✅ Isso." : "❌ Não."} ${porque}`;
        certas += i === certa; feitas++;
        $("placarQuiz").textContent = `Acertos: ${certas} de ${feitas}.`;
      };
      botoes.append(b);
    });
    caixa.append(titulo, botoes, resposta);
    $("quiz").append(caixa);
  });
})();
