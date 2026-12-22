/* Botão que escolhe onde os cérebros são simulados: processador (CPU) ou placa de vídeo (GPU) do Kaggle.
   Com a GPU ligada aparece o tamanho "horda", em que todas as moscas do território lutam, cada uma
   com o seu cérebro. */
window.Gpu = (() => {
  const botao = document.createElement("button");
  botao.id = "botaoGpu"; botao.className = "sec";
  $("vel").closest("label").before(botao);
  const horda = new Option("horda: todas as moscas, até 64 contra 48 (GPU)", "horda");

  let placas = 0, ligada = localStorage.getItem("enxameGpu") === "sim", antes = "grande";
  let rapido = false;  // motor em C no processador: aguenta a horda sem placa
  const usando = () => ligada && placas > 0;

  function pintar() {
    botao.disabled = !placas;
    botao.hidden = !placas && rapido;
    botao.textContent = !placas ? "⚡ GPU indisponível" : ligada ? "⚡ GPU ligada" : "⚡ GPU desligada";
    botao.title = !placas ? "O Kaggle está sem acelerador, ou a placa ainda está carregando."
      : "Liga e desliga o uso da placa de vídeo pelo jogo. A sessão do Kaggle continua gastando a cota de GPU enquanto estiver aberta com o acelerador.";
    botao.style.outline = usando() ? "2px solid #6ee05a" : "";
    const tem = horda.parentNode === $("tamanho");
    horda.text = usando() ? "horda: todas as moscas, até 64 contra 48 (GPU)" : "horda: todas as moscas, até 64 contra 48";
    if ((usando() || rapido) && !tem) {
      antes = $("tamanho").value;
      $("tamanho").add(horda);
      if (usando()) { $("tamanho").value = "horda"; $("tamanho").dispatchEvent(new Event("change")); }
    } else if (!usando() && !rapido && tem) {
      const escolhida = $("tamanho").value === "horda";
      horda.remove();
      if (escolhida) { $("tamanho").value = antes; $("tamanho").dispatchEvent(new Event("change")); }
    }
  }

  botao.onclick = () => {
    ligada = !ligada;
    localStorage.setItem("enxameGpu", ligada ? "sim" : "nao");
    pintar();
    registrar(ligada ? "GPU ligada: os cérebros passam a ser simulados na placa de vídeo." : "GPU desligada: os cérebros voltam para o processador.");
  };

  const antesPedir = pedirVivo;
  pedirVivo = (rota, corpo, rotulos) => {
    if (usando()) corpo.motor = "gpu";
    else if (!rapido) { corpo.a = Math.min(8, corpo.a); corpo.d = Math.min(6, corpo.d); }
    return antesPedir(rota, corpo, rotulos);
  };

  async function olhar() {
    try {
      const r = await (await fetch("/status")).json();
      if (r.motor === "c" && !rapido) { rapido = true; window.MotorRapido = true; dispatchEvent(new Event("motorrapido")); pintar(); }
      if (!r.motor) { setTimeout(olhar, 2000); return; }
      if (r.gpus_prontas !== placas && (!r.gpus || r.gpus_prontas === r.gpus)) { placas = r.gpus_prontas || 0; pintar(); }
      if (!r.gpus || r.gpus_prontas === r.gpus) return;
    } catch (e) { /* servidor subindo */ }
    setTimeout(olhar, 4000);
  }
  pintar(); olhar();
  return { usando, placas: () => placas };
})();
