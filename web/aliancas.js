/* Alianças e traições entre os três enxames. Regra do jogo: aliados não se atacam.
   Quem ataca um aliado trai o pacto e paga em humor. Os Rebeldes não fazem acordo. */
(() => {
  const DURACAO = 5;
  const pactos = () => E.aliancas || (E.aliancas = []);
  const traidores = () => E.traidores || (E.traidores = {});  // enxame -> turno até quando ninguém confia nele
  const pacto = (a, b) => pactos().find(p => p.a === Math.min(a, b) && p.b === Math.max(a, b));
  window.aliados = (a, b) => a !== b && !!pacto(a, b);

  const nome = k => JOG[k].nome;
  const vivos = () => [0, 1, 2].filter(k => terr(k).length);
  const forca = k => terr(k).reduce((s, t) => s + E.moscas[t], 0) + terr(k).length * 4;
  const confiavel = k => !(traidores()[k] > E.turno);

  function anunciar(titulo, texto, cor, classe) {
    Epico.cartao(titulo, texto, cor, classe === "luto");
    Epico.verso(texto, classe);
    registrar(`🤝 ${texto}`);
  }

  function aliar(a, b, motivo) {
    if (a === b || pacto(a, b)) return false;
    pactos().push({ a: Math.min(a, b), b: Math.max(a, b), ate: E.turno + DURACAO });
    anunciar("Um pacto é selado", `${nome(a)} e ${nome(b)} juram não se atacar por ${DURACAO} turnos. ${motivo}`, "#8fd3ff", "gloria");
    return true;
  }

  function trair(traidor, traido) {
    const p = pacto(traidor, traido);
    if (!p) return false;
    E.aliancas = pactos().filter(x => x !== p);
    traidores()[traidor] = E.turno + 4;
    terr(traidor).forEach(t => mudarHumor(t, -.15));
    terr(traido).forEach(t => mudarHumor(t, .15));
    anunciar("Traição!", `As ${nome(traidor)} quebram o juramento e atacam ${nome(traido) === "Você" ? "você" : "as " + nome(traido)}. A vergonha pesa em casa; a fúria acende do outro lado.`.replace("As Você quebram o juramento e atacam", "Você quebra o juramento e ataca"), "#ff7a7a", "luto");
    desenhar();
    return true;
  }

  /* Na virada do turno: pactos vencem, o forte provoca união contra si e a cobiça trai. */
  function diplomacia() {
    for (const p of pactos().slice()) {
      const morto = !terr(p.a).length || !terr(p.b).length;
      if (morto || p.ate <= E.turno) {
        E.aliancas = pactos().filter(x => x !== p);
        if (!morto) anunciar("O pacto termina", `O juramento entre ${nome(p.a)} e ${nome(p.b)} chega ao fim.`, "#c9ced6", "");
        continue;
      }
      // o computador trai quando o aliado fica muito fraco
      for (const [x, y] of [[p.a, p.b], [p.b, p.a]]) {
        if (!gente(x) && forca(x) > forca(y) * 1.8 && Math.random() < .3) { trair(x, y); break; }
      }
    }
    const k = vivos().sort((a, b) => forca(b) - forca(a));
    if (k.length === 3 && !pactos().length && forca(k[0]) > forca(k[1]) * 1.1 && Math.random() < .7) {
      const [a, b] = [k[1], k[2]];
      // o jogador humano não entra em pacto sem pedir
      if (confiavel(a) && confiavel(b) && (!gente(a) && !gente(b))) aliar(a, b, `As duas temem o poder de ${nome(k[0])}.`);
    }
  }

  function propor(outro, quem = 0) {
    if (pacto(quem, outro) || !confiavel(quem)) return;
    const lider = vivos().sort((a, b) => forca(b) - forca(a))[0];
    const chance = outro === lider ? .15 : forca(quem) < forca(outro) ? .45 : .8;
    if (!quem) E.propos = E.turno;
    if (Math.random() < chance) aliar(quem, outro, quem ? `A proposta partiu de ${nome(quem)}.` : "Foi você quem estendeu a asa.");
    else anunciar("Proposta recusada", `As ${nome(outro)} riem da proposta de ${nome(quem)}.`, JOG[outro].cor, "luto");
    desenhar();
  }

  /* ---------- atacar um aliado, de qualquer jeito, é traição ---------- */
  const vigiar = original => async (de, para) => {
    const a = E.dono[de], b = E.dono[para];
    if (de && para && aliados(a, b)) trair(a, b);
    return original(de, para);
  };
  lutar = vigiar(lutar);
  const bombardearAntes = bombardear, gasAntes = lancarGas, nuclearAntes = lancarNuclear;
  bombardear = vigiar(bombardearAntes);
  lancarGas = async (de, para) => podeGas(de, para) ? vigiar(gasAntes)(de, para) : false;
  lancarNuclear = async (de, para) => apocalipse() && E.nucleares[E.dono[de]] > 0 ? vigiar(nuclearAntes)(de, para) : false;

  /* ---------- tela ---------- */
  const painel = document.createElement("div");
  painel.id = "pactos";
  painel.style.marginTop = "8px";
  $("placar").after(painel);

  const desenharAntes = desenhar;
  desenhar = () => {
    desenharAntes();
    painel.textContent = pactos().length
      ? pactos().map(p => `🤝 ${nome(p.a)} + ${nome(p.b)} (mais ${Math.max(0, p.ate - E.turno)} turnos)`).join(" · ")
      : "Nenhuma aliança no momento.";
    if (E.fim !== null || E.auto || E.vez || E.escolha) return;
    const outro = alvo ? E.dono[alvo] : null;
    if (outro === 1 || outro === 2) {
      if (aliados(0, outro)) botao(`🗡 Romper o pacto com ${nome(outro)}`, () => trair(0, outro), ocupado, "especiais");
      else botao(`🤝 Propor aliança às ${nome(outro)}`, () => propor(outro), ocupado || !confiavel(0) || E.propos === E.turno, "especiais");
    }
  };

  const { turno } = Epico;
  Epico.turno = n => { turno(n); if (E.fim === null) diplomacia(); };

  const guia = document.createElement("details");
  guia.innerHTML = "<summary><b>Alianças e traições</b></summary>" +
    `<p>Quando um enxame fica forte demais, os outros dois podem se unir por ${DURACAO} turnos. Você também pode propor: escolha um território seu, clique num inimigo vizinho e use <b>Propor aliança</b> (1 tentativa por turno).</p>` +
    "<p>Aliados não se atacam. Atacar, bombardear ou envenenar um aliado é <b>traição</b>: o seu humor cai, o dele sobe, e por 4 turnos ninguém faz pacto com você. O computador também trai quando o aliado fica fraco.</p>";
  $("ajuda").append(guia);

  window.Aliancas = { aliar, trair, propor, diplomacia };
  desenhar();
})();
