/* Servidor remoto (Kaggle): a chave vem no endereço, ?chave=... */
const CHAVE_URL = new URLSearchParams(location.search).get("chave");
if (CHAVE_URL) sessionStorage.setItem("chaveEnxame", CHAVE_URL);
let PARALELO = 1;
/* Dois modos (escolhidos em sala.js), cada um com a SUA guerra salva. O sandbox usa a chave de sempre
   ("enxameSalvo"); no Mundo das moscas os acessos a ela vão para "enxameSalvoMundo". */
const MODO = location.hash.startsWith("#sala=") ? null : sessionStorage.getItem("enxameModo");
if (MODO === "mundo") {
  const P = Storage.prototype, outra = k => k === "enxameSalvo" ? "enxameSalvoMundo" : k;
  try {  // a guerra que já existia e era das moscas sozinhas passa a valer também como o mundo (a original fica)
    const antiga = localStorage.getItem("enxameSalvo");
    if (!localStorage.getItem("enxameSalvoMundo") && antiga && JSON.parse(antiga).E.auto) localStorage.setItem("enxameSalvoMundo", antiga);
  } catch (e) { /* sem espaço ou salvamento estragado */ }
  for (const m of ["getItem", "setItem", "removeItem"]) {
    const antes = P[m];
    P[m] = function (k, ...resto) { return antes.call(this, outra(k), ...resto); };
  }
}
const CABECALHO = { "X-Chave": sessionStorage.getItem("chaveEnxame") || "" };
const VIZ = ("ala-cno ala-ext* cno-cne cno-euo cne-eul cne-gro* euo-eul euo-mex eul-mex gro-bri* " +
  "mex-and and-ama and-pla and-sul ama-pla pla-sul ama-gui* " +
  "bri-esc* bri-oci* esc-cen* esc-ori oci-cen oci-mag* cen-bal cen-ori bal-ori bal-omd ori-omd ori-per ori-est ori-sio " +
  "mag-gui mag-nil mag-con gui-con nil-con nil-les nil-omd con-les con-afs les-afs les-omd* " +
  "omd-per per-est per-ind per-chi est-sio est-chi sio-sic sio-chi sic-ext sic-chi ext-chi ext-jap* " +
  "chi-ind chi-sud chi-jap* ind-sud sud-ins* ins-auo* ins-aul* auo-aul").split(" ");
const CONT = {
  an: ["América do Norte", 4], as: ["América do Sul", 2], eu: ["Europa", 4],
  af: ["África", 3], az: ["Ásia", 6], oc: ["Oceania", 2],
};
const JOG = [
  { nome: "Você", cor: "#d9534f" },
  { nome: "Varejeiras", cor: "#3f9d6b" },
  { nome: "Mutucas", cor: "#8a6fd1" },
  { nome: "Rebeldes", cor: "#e08a2e" },
];
const rosto = h => h < .25 ? "😡" : h < .45 ? "😟" : h < .65 ? "😐" : h < .85 ? "🙂" : "😄";
const OBJETIVOS = [
  { texto: "Dominar a Ásia e a América do Sul.", c: ["az", "as"] },
  { texto: "Dominar a Ásia e a África.", c: ["az", "af"] },
  { texto: "Dominar a América do Norte e a África.", c: ["an", "af"] },
  { texto: "Dominar a América do Norte e a Oceania.", c: ["an", "oc"] },
  { texto: "Dominar a Europa, a Oceania e a América do Sul.", c: ["eu", "oc", "as"] },
  { texto: "Conquistar 22 territórios.", n: 22 },
];

const viz = {};
for (const id in MAPA) viz[id] = [];
for (const par of VIZ) {
  const [a, b] = par.replace("*", "").split("-");
  viz[a].push(b); viz[b].push(a);
}

let E, sel = null, alvo = null, ocupado = false, partida = 0;
// colônia comandada por gente: você (fora do automático) ou um amigo na sala. O computador não decide por ela.
const gente = j => j === 0 ? !E.auto : !!window.Sala?.amigos?.()[j];
const $ = id => document.getElementById(id);
const sorteio = lista => lista[Math.floor(Math.random() * lista.length)];
const terr = j => Object.keys(MAPA).filter(t => E.dono[t] === j);
const dominaCont = (j, c) => Object.keys(MAPA).every(t => MAPA[t].cont !== c || E.dono[t] === j);
const reforcoDe = j => Math.max(6, terr(j).length) +
  Object.keys(CONT).reduce((s, c) => s + (dominaCont(j, c) ? CONT[c][1] : 0), 0) + (window.extraReforcoSoc?.(j) || 0);

function novoJogo() {
  const ids = Object.keys(MAPA);
  for (let i = ids.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[k]] = [ids[k], ids[i]];
  }
  const obj = OBJETIVOS.slice().sort(() => Math.random() - .5);
  E = { dono: {}, moscas: {}, obj, fase: "reforco", reforco: 0, movidas: {}, fim: null, vez: 0, treinou: false, hist: [[], [], [], []], memoria: null, humor: {}, rebeldes: false, turno: 1, pausado: false, acucar: [6, 6, 6, 6], oper: {}, caca: {}, bombas: [0, 0, 0, 0], vassalo: {}, escolha: null, nucleares: [0, 0, 0, 0], radio: {}, confirmaNuke: null, crise: [0, 0, 0, 0], inverno: 0, gas: {}, gases: [0, 0, 0, 0] };
  E.obj[3] = { n: 28, texto: "Os Rebeldes querem dominar 28 territórios." };  // sem isto, uma vitória rebelde travava o jogo
  E.poder = sortearPoderes(); E.usouPoder = false;
  { const ps = Object.keys(PERS).sort(() => Math.random() - .5); E.pers = ["equilibrada", ps[0], ps[1], "agressiva"]; }
  fetch("/esquecer", { method: "POST", body: "{}", headers: CABECALHO }).catch(() => {});
  const inicio = +$("inicio").value;
  ids.forEach((t, i) => { E.dono[t] = i % 3; E.moscas[t] = inicio; E.humor[t] = .6; E.oper[t] = 0; E.caca[t] = 0; E.vassalo[t] = false; E.radio[t] = 0; E.gas[t] = 0; });
  sel = alvo = null; ocupado = false; partida++;
  nomear(); aba("mapa"); Epico.novo();
  $("diario").textContent = "";
  $("aprendizado").textContent = "Nada aprendido ainda.";
  Duelo.texto("Clique num território seu para começar.");
  E.reforco = reforcoDe(0);
  registrar("Novo jogo. Os territórios foram sorteados.");
  desenhar();
}

function registrar(texto) {
  const p = document.createElement("div");
  p.textContent = texto;
  $("diario").prepend(p);
}

function venceu(j) {
  const o = E.obj[j];
  const cumpriu = o.n ? terr(j).length >= o.n : o.c.every(c => dominaCont(j, c));
  const sozinho = [0, 1, 2, 3].every(k => k === j || !terr(k).length);
  return cumpriu || sozinho;
}

function checarFim(j) {
  if (E.fim === null && venceu(j)) {
    E.fim = j;
    registrar(`${JOG[j].nome}: vitória! Objetivo: ${E.obj[j].texto}`); Epico.fim(j);
  } else if (E.fim === null && !E.auto && !terr(0).length) {
    E.fim = -1;
    registrar("Seu enxame foi eliminado.");
  }
}

/* ---------- batalha ---------- */
const esperar = ms => new Promise(r => setTimeout(r, ms));

async function pedir(rota, corpo) {
  if (window.SEM_CEREBRO) return null;
  for (let tentativa = 0; tentativa < 4; tentativa++) {
    try {
      const r = await fetch(rota, { method: "POST", body: JSON.stringify(corpo), headers: CABECALHO });
      const j = await r.json();
      if (r.ok && !j.erro) return j;
      console.warn("cérebro:", j.erro);
    } catch (e) { /* servidor ainda subindo: tenta de novo */ }
    $("cerebro").textContent = "cérebro: reconectando…";
    await esperar(2500);
  }
  $("cerebro").textContent = "cérebro: sem resposta";
  return null;
}

/* Lê a transmissão do cérebro: cada linha é um pedaço de 25 ms simulados. */
async function pedirVivo(rota, corpo, rotulos) {
  corpo.dur = +$("duracao").value;
  const resp = await fetch(rota, { method: "POST", body: JSON.stringify(corpo), headers: CABECALHO });
  if (!resp.ok) throw new Error((await resp.json().catch(() => ({}))).erro || "erro " + resp.status);
  const leitor = resp.body.getReader(), dec = new TextDecoder();
  let resto = "", vista = null, final = null;
  while (true) {
    const { done, value } = await leitor.read();
    if (done) break;
    resto += dec.decode(value, { stream: true });
    const linhas = resto.split("\n"); resto = linhas.pop();
    for (const l of linhas) {
      const m = JSON.parse(l);
      if (m.erro) throw new Error(m.erro);
      if (m.hz) {
        vista = Arena.vivo(rotulos, m.hz); window.Monitor?.inicio(rotulos, m.hz);
        const caixa = $("grafos3d"); caixa.textContent = "";
        caixa.style.gridTemplateColumns = `repeat(${m.hz.length}, 1fr)`;
        m.hz.forEach(() => caixa.append(document.createElement("canvas")));
      }
      else if (m.fim) { final = m.fim; window.Monitor?.fim(final); }
      else if (m.grafo !== undefined) { window.Monitor?.pronta(m.k, m.mn9);  // a simulação desta mosca acabou: mostra o caminho que o sinal fez
        const c = $("grafos3d").children[m.k];
        if (c) { Grafo.desenhar(c, m.grafo, 200, rotulos[m.k].cor); c.title = `${rotulos[m.k].titulo}: ${m.mn9} esticadas de tromba`; }
      }
      else if (vista) { vista.adicionar(m.k, m.t, m.i, m.agora); window.Monitor?.pedaco(m.k, m.t, m.i, m.agora, m.dur); }
      if (m.k !== undefined && $("arena").hidden) Duelo.texto(`Cérebro ao vivo: ${rotulos[m.k].titulo}, ${m.agora} de 200 ms simulados. Abra a aba "Cérebro em 3D" para ver os neurônios acendendo.`);
    }
  }
  if (!final) throw new Error("transmissão cortada");
  vista.terminar(final.lados);
  return final;
}

/* Duração menor que 200 ms dá menos esticadas: multiplica para manter a mesma escala de placar. */
function escalar(r) { const f = 200 / +$("duracao").value; if (f !== 1) { r.a = Math.round(r.a * f); r.d = Math.round(r.d * f); } }

async function disparos(a, d, usarCerebro, ca, cd, ba = 0, bd = 0, rotulos = null, ga = false, gd = false) {
  if (usarCerebro && !$("rapida").checked && rotulos) {  // uma simulação por mosca, ao vivo
    try {
      const r = await pedirVivo("/vivo/moscas", { a, d, ca, cd, ba, bd, ga, gd }, rotulos);
      escalar(r);
      guardarMemoria(r.memoria);
      return { ...r, real: true, vivo: true };
    } catch (e) { console.warn("ao vivo falhou:", e); registrar("A transmissão ao vivo falhou; usei o modo normal."); }
  }
  if (usarCerebro && !$("rapida").checked) {
    const r = await pedir("/batalha", { a: Math.min(3, a), d: Math.min(2, d), ca, cd, ba, bd, dur: +$("duracao").value });
    if (r) { escalar(r); r.a = Math.round(r.a * a / Math.min(3, a)); r.d = Math.round(r.d * d / Math.min(2, d)); guardarMemoria(r.memoria); return { ...r, real: true }; }
    registrar("O cérebro não respondeu: esta batalha foi sorteada.");
  }
  const soma = (n, b, ruim) => Array.from({ length: n }, () => Math.max(0, sorteio(AMOSTRAS.defesa[1]) + Math.round(b / 5) - (ruim ? 4 : 0))).reduce((x, y) => x + y, 0);
  return { a: soma(a, ba, ga), d: soma(d, bd, gd), real: false };
}

function guardarMemoria(m) {
  if (!m) return;
  E.memoria = m;
  $("aprendizado").textContent = "";
  m.forEach((x, k) => {
    const linha = document.createElement("div");
    linha.textContent = `${JOG[k].nome}: ${x.premios} vitórias aprendidas, ${x.conexoes} conexões reforçadas`;
    $("aprendizado").append(linha);
  });
  const nota = document.createElement("small");
  nota.textContent = "Cada vitória com o cérebro reforça as conexões usadas (até 1,5× o peso original).";
  $("aprendizado").append(nota);
  if (E.hist[0].length) {
    const h = document.createElement("div");
    h.textContent = "Seus treinos (esticadas de tromba): " + E.hist[0].join(" → ");
    $("aprendizado").append(h);
  }
}

function aba(qual) {
  $("vistaMapa").hidden = qual !== "mapa";
  $("arena").hidden = qual !== "arena";
  $("abaMapa").className = qual === "mapa" ? "ativa" : "";
  $("abaArena").className = qual === "arena" ? "ativa" : "";
}

async function lutar(de, para) {
  await livre();
  const minha = partida;
  const [maxA, maxD] = TAMANHO();
  if (E.moscas[de] < 2 || E.dono[de] === E.dono[para]) return true;
  const a = Math.min(maxA, E.moscas[de] - 1), d = Math.min(maxD, E.moscas[para]);
  const ca = E.dono[de], cd = E.dono[para];
  const modoC = $("modoCerebro").value;
  const ver = modoC === "todas" || (modoC === "minhas" && (ca === 0 || cd === 0));
  const rapida = modoC === "nenhum";
  const cena = rapida ? null : Cena.lutar(de, para, a, d, JOG[ca].cor, JOG[cd].cor);
  if (cena && ver) Duelo.texto(`${MAPA[de].nome} ataca ${MAPA[para].nome}. As moscas voam até lá enquanto o cérebro simula os dois lados.`);
  const rot = [[de, "ataca"], [para, "defende"]].map(([t, verbo]) =>
    ({ titulo: JOG[E.dono[t]].nome, sub: `${verbo} em ${MAPA[t].nome} · humor ${rosto(E.humor[t])}`, cor: JOG[E.dono[t]].cor }));
  const aoVivo = ver && !rapida && $("aovivo").checked;
  // uma mosca = um cérebro: cada atacante e cada defensora tem a sua simulação
  const rotMoscas = [];
  const av = Math.min(a, 8), dv = Math.min(d, 6);  // quantas aparecem na tela (todas lutam)
  for (let k = 0; k < av; k++) rotMoscas.push({ titulo: `${JOG[ca].nome} · atacante ${k + 1}`, sub: `de ${MAPA[de].nome} · humor ${rosto(E.humor[de])}`, cor: JOG[ca].cor });
  for (let k = 0; k < dv; k++) rotMoscas.push({ titulo: `${JOG[cd].nome} · defensora ${k + 1}`, sub: `em ${MAPA[para].nome} · humor ${rosto(E.humor[para])}`, cor: JOG[cd].cor });
  if (aoVivo) { aba("arena"); Duelo.texto(`${a} atacantes e ${d} defensoras, cada mosca com o seu cérebro, ${PARALELO > 1 ? "várias ao mesmo tempo" : "uma de cada vez"}. A soma das esticadas de tromba decide.`); }
  const ba = bonus(de) + (E.poder[ca] === "veloz" ? 6 : 0) + Epico.bonus(de, ca), bd = bonus(para) + (E.poder[cd] === "blindada" ? 8 : 0) + Epico.bonus(para, cd);
  const ga = E.gas[de] > 0, gd = E.gas[para] > 0;
  rotMoscas.forEach((x, k) => { if (k < av ? ga : gd) x.sub += " · ☣ intoxicada"; });
  const r = await disparos(a, d, ver, ca, cd, ba, bd, aoVivo ? rotMoscas : null, ga, gd);
  if (aoVivo) aba("mapa");
  if (minha !== partida) { cena && cena.abortar(); return false; }
  const atacanteVence = r.a > r.d;
  const base = Math.max(1, Math.round(Math.min(a, d) / 3));
  const perda = Math.min(a, d) >= 2 && Math.abs(r.a - r.d) >= 2.5 * Math.min(a, d) ? base * 2 : base;
  if (r.lados) Epico.pensamentos(r.lados.length === rotMoscas.length ? rotMoscas : rot, r.lados);
  const perdedor = atacanteVence ? para : de;
  const conquista = perdedor === para && E.moscas[para] - perda <= 0;
  if (r.lados) {
    const fim = `${r.a} × ${r.d}: ${atacanteVence ? "o ataque vence" : "a defesa vence"} e o outro lado perde ${perda}.`;
    const arena = r.vivo ? null : Arena.mostrar(r.lados, rot);
    if (cena) await cena.chegou;
    // no painel do duelo cabe um cérebro de cada lado: mostro a 1ª atacante e a 1ª defensora
    const par = r.vivo ? [r.lados[0], r.lados[av]] : r.lados, rotPar = r.vivo ? [rotMoscas[0], rotMoscas[av]] : rot;
    await Duelo.mostrar(par, rotPar, r.vivo ? `Somando as ${a} atacantes: ${r.a}. Somando as ${d} defensoras: ${r.d}. ${fim}` : fim);
    if (!$("arena").hidden) await arena;
  } else if (cena) await cena.chegou;
  if (minha !== partida) { cena && cena.abortar(); return false; }
  if (cena) await cena.encerrar(atacanteVence, perda, conquista);
  if (minha !== partida) return false;
  E.moscas[perdedor] -= perda;
  Epico.batalha({ de, para, donoDe: ca, donoPara: cd, a, d, r, atacanteVence, perda, conquista });
  mudarHumor(atacanteVence ? de : para, .06); mudarHumor(atacanteVence ? para : de, -.1);
  registrar(`${MAPA[de].nome} ${r.a} × ${r.d} ${MAPA[para].nome}: ${atacanteVence ? "defesa" : "ataque"} perde ${perda}.`);
  pensar(ca, r.real ? `${r.vivo ? "cada mosca simulou o seu cérebro; somando," : "o cérebro respondeu:"} ${r.a} esticadas de tromba contra ${r.d}. ${atacanteVence ? "Ataque vence" : "Defesa vence"}.` : `modo rápido, SEM cérebro: sorteei ${r.a} contra ${r.d} de resultados medidos antes. ${atacanteVence ? "Ataque vence" : "Defesa vence"}.`, r.real ? "cerebro" : "regra");
  if (E.moscas[para] <= 0) {
    E.moscas[para] = 0;
    const atacante = E.dono[de];
    const leva = Math.max(1, Math.min(a, E.moscas[de] - 1));
    E.dono[para] = atacante;
    E.oper[para] = 0; E.caca[para] = 0;  // operárias e caças não sobrevivem à conquista
    E.humor[para] = .55;
    E.moscas[para] = leva;
    E.moscas[de] -= leva;
    aplicarDestino(await decidirDestino(atacante, para), atacante, para);
    checarFim(atacante);
  }
  desenhar();
  return true;
}

async function treinar() {
  if (ocupado || E.treinou) return;
  ocupado = true; E.treinou = true; desenhar();
  const minha = partida;
  Duelo.texto("Treino: o cérebro recebe açúcar e, como recompensa, reforça as conexões que usou (uns 8 s)…");
  const r = await pedir("/treinar", { c: 0 });
  if (minha !== partida) return;
  if (!r) { E.treinou = false; ocupado = false; desenhar(); return; }
  guardarMemoria(r.memoria);
  const antes = E.hist[0].length ? E.hist[0][E.hist[0].length - 1] : null;
  E.hist[0].push(r.a); guardarMemoria(r.memoria);
  const rot = [{ titulo: "Seu treino", sub: "açúcar + recompensa", cor: JOG[0].cor }, { titulo: "", sub: "sem adversário", cor: "#445" }];
  const vazio = { hz: 0, mn9: 0, mn9t: [], t: [], i: [], grafo: false, arestas: [] };
  const fim = antes === null ? `Primeiro treino: ${r.a} esticadas. A recompensa reforçou ${r.memoria[0].conexoes} conexões.` :
    `Treino: ${r.a} esticadas (no anterior, ${antes}). Conexões reforçadas: ${r.memoria[0].conexoes}.`;
  const arena = Arena.mostrar([r.lados[0], vazio], rot);
  await Duelo.mostrar([r.lados[0], vazio], rot, fim);
  registrar(fim);
  if (minha === partida) { ocupado = false; desenhar(); }
}

/* ---------- modo Apocalipse: bomba nuclear (regra de jogo, fictícia) ---------- */
const apocalipse = () => $("apocalipse").checked;
async function lancarNuclear(de, para) {
  const minha = partida, j = E.dono[de], vitima = E.dono[para];
  if (!apocalipse() || E.nucleares[j] < 1 || E.dono[para] === j) return false;
  E.nucleares[j]--;
  const eraOcupado = ocupado; ocupado = true;
  if (!$("rapida").checked) await Cena.nuclear(de, para, JOG[j].cor);
  if (minha !== partida) return false;
  const vacinado = E.poder[vitima] === "vacina";
  E.moscas[para] = 1; E.oper[para] = 0; E.caca[para] = 0; E.vassalo[para] = false;
  E.radio[para] = vacinado ? 4 : 8; E.humor[para] = .05;  // todo alvo fica radioativo; a Vacina só encurta
  // consequências para o país inteiro (a colônia atingida)
  const efeitos = [];
  for (const v of viz[para]) {  // chuva radioativa nos vizinhos: baixas e êxodo
    mudarHumor(v, vacinado ? -.1 : -.3);
    if (E.moscas[v] > 1) E.moscas[v]--;
    if (E.oper[v] > 0) E.oper[v]--;
  }
  efeitos.push("baixas e êxodo nos vizinhos");
  let mortas = 0;  // doença da radiação e fome: o país inteiro perde moscas
  terr(vitima).forEach(t => {
    mudarHumor(t, vacinado ? -.1 : -.25);
    if (t !== para && E.moscas[t] > 2) { const m = Math.ceil(E.moscas[t] * (vacinado ? .1 : .25)); E.moscas[t] -= m; mortas += m; }
  });
  if (mortas) efeitos.push(`${mortas} moscas morrem de doença da radiação nos outros territórios do país`);
  const perdeuAcucar = Math.floor(E.acucar[vitima] * (vacinado ? .15 : .3)); E.acucar[vitima] -= perdeuAcucar;
  E.crise[vitima] = vacinado ? 2 : 5;
  efeitos.push(`trauma nacional (humor de todos os territórios de ${JOG[vitima].nome} cai), −${perdeuAcucar} 🍬 e renda cortada pela metade por ${E.crise[vitima]} turnos`);
  if (!vacinado) { E.inverno = 3; efeitos.push("inverno nuclear: −1 🍬 de renda para TODOS por 3 turnos"); }
  proprias(j).forEach(t => mudarHumor(t, -.15));  // má fama de quem lança
  efeitos.push("má fama: seus territórios perdem humor");
  registrar(`☢ ${JOG[j].nome} lança uma bomba nuclear em ${MAPA[para].nome} (${JOG[vitima].nome}). ${vacinado ? "Território radioativo por 4 turnos (a Vacina cortou pela metade)." : "Território radioativo por 8 turnos."} Consequências: ${efeitos.join("; ")}.`);
  pensar(j, `☢ lancei uma bomba nuclear em ${MAPA[para].nome}. Efeitos: sobra 1 mosca, radioativo ${E.radio[para]} turnos, vizinhos −30% de humor e baixas, país atingido em crise, meus territórios −15%.`);
  Epico.cair(para, "consumida pelo clarão"); Epico.cartao("O segundo sol", `${MAPA[para].nome} deixa de existir como era.`, "#ff7a45", true);
  ocupado = eraOcupado;
  desenhar();
  return true;
}
function nuclearDoComputador(j) {
  if (!apocalipse() || terr(j).length > 6) return;  // só em desespero
  while (E.acucar[j] >= CUSTO.nuclear && E.nucleares[j] < 1) comprar(j, "nuclear", terr(j)[0]);
  if (E.nucleares[j] < 1) return null;
  const maior = Object.keys(MAPA).filter(t => E.dono[t] !== j && E.dono[t] !== undefined && !window.aliados?.(j, E.dono[t])).sort((a, b) => E.moscas[b] - E.moscas[a])[0];
  if (!maior) return null;
  pensar(j, `estou em desespero (${terr(j).length} territórios) e tenho uma bomba nuclear. REGRA: lançar no território inimigo mais populoso (${MAPA[maior].nome}).`);
  return [terr(j)[0], maior];
}

/* ---------- poderes ativos (1 vez por turno) ---------- */
function usarPoder(j, tipo, t) {
  if (E.usouPoder && j === 0) return false;
  const nome = JOG[j].nome;
  if (tipo === "animar") { mudarHumor(t, .25); registrar(`${nome} faz propaganda em ${MAPA[t].nome}: o humor sobe.`); }
  else if (tipo === "sabotar") { mudarHumor(t, -.25); registrar(`${nome} espalha boatos em ${MAPA[t].nome}: o humor despenca.`); }
  else if (tipo === "roubar") {
    const v = E.dono[t], q = Math.min(3, E.acucar[v]);
    E.acucar[v] -= q; E.acucar[j] += q; registrar(`${nome} rouba ${q} de açúcar de ${JOG[v].nome} (espiãs em ${MAPA[t].nome}).`);
  } else return false;
  if (j === 0) E.usouPoder = true;
  desenhar();
  return true;
}
function poderDoComputador(j) {
  const p = E.poder[j];
  if (p === "propaganda") {
    const triste = proprias(j).filter(t => E.humor[t] < .45).sort((a, b) => E.humor[a] - E.humor[b])[0];
    if (triste) { pensar(j, `PODER propaganda. REGRA: animar o território mais triste (${MAPA[triste].nome}, ${Math.round(E.humor[triste] * 100)}%).`); usarPoder(j, "animar", triste); return; }
    const alvo = proprias(j).flatMap(inimigos).sort((a, b) => E.moscas[b] - E.moscas[a])[0];
    if (alvo) { pensar(j, `PODER propaganda. REGRA: ninguém triste em casa; derrubar o moral do inimigo mais forte da fronteira (${MAPA[alvo].nome}).`); usarPoder(j, "sabotar", alvo); }
  } else if (p === "espias") {
    const rico = proprias(j).flatMap(inimigos).sort((a, b) => E.acucar[E.dono[b]] - E.acucar[E.dono[a]])[0];
    if (rico && E.acucar[E.dono[rico]] >= 3) { pensar(j, `PODER espiãs. REGRA: roubar do vizinho mais rico (${JOG[E.dono[rico]].nome}, ${E.acucar[E.dono[rico]]} 🍬).`); usarPoder(j, "roubar", rico); }
  }
}

/* ---------- vassalagem: conquistar, subjugar ou libertar ---------- */
function regraDoDestino(j) {
  const humorMedio = proprias(j).reduce((s, t) => s + E.humor[t], 0) / Math.max(1, proprias(j).length);
  if (humorMedio < .35) return ["libertar", `humor médio dos meus territórios é ${Math.round(humorMedio * 100)}% (baixo): libertar melhora minha fama`];
  if (terr(j).length >= 4 && vassalos(j).length < terr(j).length / 4) return ["subjugar", "tenho poucos vassalos para o meu tamanho: tributo extra de açúcar"];
  return ["conquistar", "caso padrão: incorporar o território"];
}
function decidirDestino(atacante, para) {
  if (atacante !== 0 || E.auto) { const [d, porque] = regraDoDestino(atacante); pensar(atacante, `${MAPA[para].nome} caiu. REGRA: ${porque} → ${d}.`); return Promise.resolve(d); }
  return new Promise(ok => { E.escolha = d => { E.escolha = null; ok(d); }; desenhar(); });
}
function aplicarDestino(destino, atacante, para) {
  E.vassalo[para] = false;
  if (destino === "subjugar") {
    E.vassalo[para] = true; E.humor[para] = .35;
    registrar(`${JOG[atacante].nome} subjuga ${MAPA[para].nome}: vira vassalo, paga 1 de açúcar por turno e pode se rebelar.`);
  } else if (destino === "libertar") {
    E.dono[para] = 3; E.humor[para] = .9; E.rebeldes = true;
    proprias(atacante).forEach(t => mudarHumor(t, .08));
    registrar(`${JOG[atacante].nome} liberta ${MAPA[para].nome}: nasce um país independente, e seus territórios ficam mais felizes.`);
  } else registrar(`${JOG[atacante].nome} conquista ${MAPA[para].nome}.`);
}

/* ---------- humor e guerra civil ---------- */
const bonus = t => Math.round((E.humor[t] - .5) * 20);  // humor alto = mais estímulo no cérebro (±10 Hz)
const mudarHumor = (t, d) => { E.humor[t] = Math.max(0, Math.min(1, E.humor[t] + d)); };

/* ---------- economia (etapa 1): açúcar, operárias e compras ---------- */
const PODERES = {
  veloz: "Enxame veloz (+6 Hz ao atacar)", blindada: "Colmeia blindada (+8 Hz ao defender; bombas matam 1)",
  espias: "Espiãs (rouba até 3 de açúcar, 1×/turno)", propaganda: "Propaganda (humor ±, 1×/turno)", vacina: "Vacina (humor cai metade; vassalos rebelam metade)",
};
function sortearPoderes() {
  const meu = $("poder").value, resto = Object.keys(PODERES).filter(p => p !== meu).sort(() => Math.random() - .5);
  return [meu, resto[0], resto[1], null];
}
const PERS = {
  agressiva: { nome: "Agressiva", vantagem: 1, oper: 5, caca: 4, texto: "ataca com apenas 1 mosca de vantagem, poucas operárias, muitos caças" },
  construtora: { nome: "Construtora", vantagem: 3, oper: 2, caca: 8, texto: "só ataca com 3 de vantagem, investe em operárias (açúcar), poucos caças" },
  equilibrada: { nome: "Equilibrada", vantagem: 2, oper: 3, caca: 6, texto: "ataca com 2 de vantagem, mistura economia e guerra" },
};
const persDe = j => PERS[E.pers[j]] || PERS.equilibrada;
const CUSTO = { mosca: 3, operaria: 5, caca: 6, bomba: 4, nuclear: 25, gas: 8 };
const TAMANHO = () => ({ classica: [3, 2], grande: [5, 4], epica: [8, 6], horda: [64, 48] })[$("tamanho").value];

/* ---------- arma química (regra do jogo, fictícia): gás que enfraquece as sinapses ---------- */
const podeGas = (de, para) => !!de && !!para && E.gases[E.dono[de]] > 0 && E.dono[para] !== E.dono[de] && (viz[de].includes(para) || (E.caca[de] > 0 && alcance(de).includes(para)));
function contaminar(t, turnos) { E.gas[t] = Math.max(E.gas[t], turnos); mudarHumor(t, -.2); }
async function lancarGas(de, para) {
  if (!podeGas(de, para)) return false;
  const j = E.dono[de], vitima = E.dono[para];
  E.gases[j]--;
  const vacinado = E.poder[vitima] === "vacina";
  contaminar(para, vacinado ? 1 : 3);
  const vento = viz[para].filter(v => E.dono[v] !== j);
  let soprou = null;
  if (vento.length && Math.random() < .4) { soprou = sorteio(vento); contaminar(soprou, 2); }
  proprias(j).forEach(t => mudarHumor(t, -.08));  // remorso: quem usa veneno perde moral em casa
  Cena.aviso(para, "☣ GÁS", "#9acd32");
  const texto = `${JOG[j].nome} solta gás venenoso em ${MAPA[para].nome}${soprou ? "; o vento leva a nuvem até " + MAPA[soprou].nome : ""}.`;
  registrar("☣ " + texto); Epico.verso(texto, "luto"); Epico.cartao("A nuvem verde", texto, "#9acd32", true);
  pensar(j, `arma química em ${MAPA[para].nome}: por ${vacinado ? 1 : 3} turno(s) as moscas de lá lutam com o cérebro intoxicado (sinapses 5% mais fracas, o que já corta mais ou menos pela metade as esticadas de tromba) e perdem soldadas. Meus territórios perdem 8% de humor.`);
  desenhar();
  return true;
}
const proprias = j => terr(j).filter(t => !E.vassalo[t] && !E.radio[t]);  // radioativos também ficam parados  // vassalos não lutam nem recebem reforço
const vassalos = j => terr(j).filter(t => E.vassalo[t]);
const operarias = j => terr(j).reduce((s, t) => s + E.oper[t], 0);
const rendaBruta = j => Math.floor(terr(j).filter(t => !E.radio[t]).length / 3) + 2 * operarias(j) + vassalos(j).length +
  Object.keys(CONT).reduce((s, c) => s + (dominaCont(j, c) ? CONT[c][1] : 0), 0);
/* crise nuclear: metade da renda; inverno nuclear: -1 para todos */
const renda = j => Math.max(0, Math.floor(rendaBruta(j) / (E.crise[j] > 0 ? 2 : 1)) - (E.inverno > 0 ? 1 : 0) + (window.extraRenda?.(j) || 0));
const cacas = j => terr(j).reduce((s, t) => s + E.caca[t], 0);
/* território inimigo a até 2 saltos: alcance de um caça */
const alcance = t => {
  const r = new Set();
  for (const v of viz[t]) { r.add(v); for (const w of viz[v]) r.add(w); }
  return [...r].filter(x => x !== t && E.dono[x] !== E.dono[t]);
};
const podeBombardear = (de, para) => E.caca[de] > 0 && E.bombas[E.dono[de]] > 0 && E.moscas[para] >= 2 && alcance(de).includes(para);

async function bombardear(de, para) {
  const minha = partida, j = E.dono[de], alvoDono = E.dono[para];
  const vitimas = Math.min(E.poder[alvoDono] === "blindada" ? 1 : 2, E.moscas[para] - 1), abatido = Math.random() < .25;
  E.bombas[j]--;
  const eraOcupado = ocupado;
  ocupado = true;
  if (!$("rapida").checked) await Cena.bombardear(de, para, JOG[j].cor, vitimas, abatido);
  if (minha !== partida) return false;
  E.moscas[para] -= vitimas;
  let extra = "";
  if (E.oper[para] > 0) { E.oper[para]--; extra = " e uma operária"; }
  if (abatido) E.caca[de]--;
  mudarHumor(para, -.12);
  registrar(`${JOG[j].nome} bombardeia ${MAPA[para].nome} a partir de ${MAPA[de].nome}: mata ${vitimas} soldada(s)${extra}.${abatido ? " O caça foi abatido." : ""}`);
  pensar(j, `bombardeio: ${vitimas} baixas em ${MAPA[para].nome} (dono: ${JOG[alvoDono].nome}). Ninguém conquista com bomba: só enfraquece para o ataque terrestre.`);
  ocupado = eraOcupado;
  desenhar();
  return true;
}

function comprar(j, tipo, t) {
  if (tipo !== "bomba" && tipo !== "nuclear" && tipo !== "gas" && (E.dono[t] !== j || E.radio[t])) return false;
  if (E.acucar[j] < CUSTO[tipo]) return false;
  E.acucar[j] -= CUSTO[tipo];
  if (tipo === "mosca") E.moscas[t]++;
  else if (tipo === "operaria") E.oper[t]++;
  else if (tipo === "caca") E.caca[t]++;
  else if (tipo === "nuclear") E.nucleares[j]++;
  else if (tipo === "gas") E.gases[j]++;
  else E.bombas[j]++;
  return true;
}

function inicioDeTurno(j) {
  if (E.crise[j] > 0) E.crise[j]--;
  if (j === 0 && E.inverno > 0) { E.inverno--; if (!E.inverno) registrar("O inverno nuclear acabou: o céu clareou."); }
  for (const t of terr(j)) if (E.radio[t] > 0) { E.radio[t]--; if (E.radio[t] === 0) registrar(`A radiação de ${MAPA[t].nome} acabou.`); else E.humor[t] = Math.min(E.humor[t], .15); }
  if (terr(j).length) {
    const g = renda(j);
    E.acucar[j] += g;
    if (j === 0) registrar(`Seu enxame produziu ${g} de açúcar (1 a cada 3 territórios + ${operarias(j)} operárias × 2 + ${vassalos(j).length} tributos de vassalos + bônus). Saldo: ${E.acucar[0]}.`);
  }
  for (const t of terr(j)) if (E.gas[t] > 0) {
    E.gas[t]--;
    const mortas = Math.min(E.moscas[t] - 1, Math.ceil(E.moscas[t] * .2));
    if (mortas > 0) { E.moscas[t] -= mortas; registrar(`☣ O veneno mata ${mortas} soldada(s) em ${MAPA[t].nome}.`); if (Math.random() < .3) Epico.cair(t, "sufocada pela nuvem verde"); }
  }
  if (j === 3 || !terr(j).length) return;
  const meus = terr(j), grande = Math.max(0, meus.length - 10);
  for (const t of meus) {  // cercada = triste; em paz = melhora; império enorme = todos descontentes
    if (E.vassalo[t]) mudarHumor(t, -.03);  // opressão: o vassalo azeda a cada turno
    mudarHumor(t, (ameaca(t) > E.moscas[t] * 1.5 ? -.06 * (E.poder[j] === "vacina" ? .5 : 1) : 0) + (inimigos(t).length ? 0 : .02) - .015 * grande);
  }
  for (const t of meus) {
    if (terr(j).length > 1 && E.humor[t] < .2 && Math.random() < (.04 + (.2 - E.humor[t]) * 2) * (E.poder[j] === "vacina" ? .5 : 1)) {
      const triste = rosto(E.humor[t]);
      const eraVassalo = E.vassalo[t];
      E.dono[t] = 3; E.humor[t] = .6; E.rebeldes = true; E.vassalo[t] = false;
      registrar(`${eraVassalo ? "Vassalo livre! " : ""}Guerra civil! ${MAPA[t].nome} se rebela contra ${JOG[j].nome} e declara independência.`);
      Cena.aviso(t, "GUERRA CIVIL!", JOG[3].cor);
      Epico.cartao("Guerra civil", `${MAPA[t].nome} rasga a bandeira de ${JOG[j].nome}.`, JOG[3].cor, true);
      Epico.verso(`Irmã contra irmã: ${MAPA[t].nome} já não obedece a ${JOG[j].nome}.`, "luto"); Epico.cair(t, "morta pelas próprias irmãs");
      Duelo.texto(`Guerra civil: ${MAPA[t].nome} estava descontente (${triste}) e se rebelou contra ${JOG[j].nome}.`);
    }
  }
}

/* ---------- decisões ao vivo ---------- */
function pensar(j, texto, tipo = "regra") {
  const p = $("decisoes"); if (!p) return;
  const l = document.createElement("div");
  l.className = "dec " + tipo;
  const quem = document.createElement("b"); quem.textContent = JOG[j].nome + ": "; quem.style.color = JOG[j].cor;
  l.append(quem, texto);
  p.prepend(l);
  while (p.children.length > 40) p.lastChild.remove();
}

const rodada_vazia = j => !proprias(j).some(de => inimigos(de).some(p => E.moscas[de] >= E.moscas[p] + persDe(j).vantagem));

/* ---------- guia de regras (gerado dos mesmos números que o jogo usa) e dicas ---------- */
function montarGuia() {
  const g = $("guia"); g.textContent = "";
  const h = (t) => { const e = document.createElement("h4"); e.textContent = t; g.append(e); };
  const p = (t) => { const e = document.createElement("div"); e.textContent = t; g.append(e); };
  const tabela = linhas => { const t = document.createElement("table"); for (const l of linhas) { const r = t.insertRow(); l.forEach(c => { r.insertCell().textContent = c; }); } g.append(t); };
  h("Seu turno, em 3 fases");
  p("1) Reforço: ganha moscas (metade dos territórios, mínimo 3, mais bônus de continente inteiro) e as coloca clicando nos seus territórios. 2) Ataque: escolha um território seu com 2+ moscas, depois um vizinho inimigo. 3) Movimento: leve moscas sobrando para um vizinho seu. Depois, passe a vez.");
  h("Compras (açúcar 🍬)");
  tabela([["Item", "Custo", "O que faz"],
    ["Mosca", CUSTO.mosca, "soldada no território selecionado"],
    ["Operária 🐝", CUSTO.operaria, "não luta; rende +2 🍬 por turno; morre se o território cair"],
    ["Caça ✈️", CUSTO.caca, "alcança inimigos a 2 territórios; 25% de ser abatido ao bombardear"],
    ["Bomba 💣", CUSTO.bomba, "estoque da colônia; cada bombardeio gasta 1 e mata até 2 soldadas (deixa 1)"],
    ["Nuclear ☢", CUSTO.nuclear, "só no modo Apocalipse; devasta um território do mapa inteiro"],
    ["Gás ☣", CUSTO.gas, "em vizinho (ou a 2 passos com caça): 3 turnos matando 20% por turno e enfraquecendo as sinapses das moscas; o vento pode espalhar; quem usa perde humor"]]);
  p("Renda por turno: 1 🍬 a cada 3 territórios + 2 por operária + 1 por vassalo + bônus de continente.");
  h("Batalha (o cérebro decide)");
  p("Quantas moscas lutam depende do tamanho escolhido nas configurações (3 contra 2, 5 contra 4 ou 8 contra 6); cada mosca tem o seu cérebro simulado (200 ms). Uma heroína no território dá +4 Hz. Quem somar mais esticadas de tromba (neurônio MN9) vence; empate favorece a defesa. O perdedor perde cerca de um terço do tamanho da batalha, e o dobro se levar uma surra. Humor e poderes mexem no estímulo (Hz) do cérebro.");
  h("Ao conquistar");
  p("Conquistar (incorpora), Subjugar (vassalo: paga tributo, não luta, pode se rebelar) ou Libertar (país independente; seus territórios ficam mais felizes).");
  h("Humor 😡→😄 e guerra civil");
  p("Sobe com vitórias e reforços; cai com derrotas, cerco, vassalagem e impérios com mais de 10 territórios. Humor abaixo de 20% pode virar rebelião: o território vira dos Rebeldes.");
  h("Poderes");
  tabela([["Poder", "Efeito"], ...Object.entries(PODERES).map(([k, v]) => [v.split(" (")[0], v.includes("(") ? v.slice(v.indexOf("(") + 1, -1) : ""])]);
  h("Personalidades do computador");
  tabela([["Tipo", "Comportamento"], ...Object.values(PERS).map(x => [x.nome, x.texto])]);
  h("Vitória");
  p("Cumprir seu objetivo secreto ou ser o último vivo. Honestidade: o cérebro só decide o resultado de cada batalha; as escolhas do computador, o humor, o aprendizado e as armas são regras do jogo.");
}

function dica() {
  if (E.fim !== null || E.auto || E.vez || E.escolha) return "";
  const meus = proprias(0), tristes = meus.filter(t => E.humor[t] < .3);
  if (tristes.length) return `Cuidado: ${MAPA[tristes[0]].nome} está ${rosto(E.humor[tristes[0]])} e pode se rebelar. Vitórias, reforços e propaganda animam o território.`;
  if (E.acucar[0] >= CUSTO.operaria && operarias(0) < Math.ceil(meus.length / 3)) return `Você tem ${E.acucar[0]} 🍬: operárias rendem +2 por turno e se pagam em 3 turnos.`;
  if (E.fase === "ataque" && !sel) return "Dica: ataque onde você tem 2+ moscas de vantagem; no cérebro, mais moscas = mais estímulo = mais esticadas de tromba.";
  if (E.fase === "reforco" && E.reforco > 0) return "Dica: reforce a fronteira, onde há inimigos por perto.";
  if (vassalos(0).length) return `Você tem ${vassalos(0).length} vassalo(s): pagam tributo, mas o humor deles cai a cada turno e podem se rebelar.`;
  return "";
}

/* ---------- computador ---------- */
let ATRASO = 500;
const dormir = ms => new Promise(r => setTimeout(r, ms));
/* Pausa global: quem espera aqui só continua quando o jogador retoma. */
async function livre() { while (E && E.pausado) await dormir(150); }
const pausa = async ms => { await dormir(ms / VEL()); await livre(); };
const inimigos = t => viz[t].filter(v => E.dono[v] !== E.dono[t]);
const ameaca = t => inimigos(t).reduce((s, v) => s + E.moscas[v], 0);

async function computador(j) {
  const minha = partida;
  inicioDeTurno(j);
  if (!proprias(j).length) return;
  // compras: operárias no interior (rendem açúcar), moscas na fronteira
  const nuc = nuclearDoComputador(j);  // antes das compras, senão o açúcar acaba
  const compras = [];
  while (proprias(j).length) {
    const interior = proprias(j).filter(t => !inimigos(t).length), fronteira = proprias(j).filter(t => inimigos(t).length);
    if (E.acucar[j] >= CUSTO.operaria && operarias(j) < Math.ceil(proprias(j).length / persDe(j).oper)) {
      const t = interior[0] || proprias(j)[0]; comprar(j, "operaria", t); compras.push(`operária em ${MAPA[t].nome}`);
    } else if (E.acucar[j] >= CUSTO.bomba && cacas(j) > E.bombas[j]) {
      comprar(j, "bomba", proprias(j)[0]); compras.push("bomba");
    } else if (E.acucar[j] >= CUSTO.caca && cacas(j) < Math.ceil(proprias(j).length / persDe(j).caca) && fronteira.length) {
      const t = fronteira.sort((a, b) => E.moscas[b] - E.moscas[a])[0]; comprar(j, "caca", t); compras.push(`caça em ${MAPA[t].nome}`);
    } else if (E.acucar[j] >= CUSTO.mosca && fronteira.length) {
      const t = fronteira.sort((a, b) => (ameaca(b) - E.moscas[b]) - (ameaca(a) - E.moscas[a]))[0]; comprar(j, "mosca", t); compras.push(`mosca em ${MAPA[t].nome}`);
    } else break;
  }
  poderDoComputador(j);
  const forte = proprias(j).flatMap(de => inimigos(de).map(para => [de, para])).filter(([, p]) => !E.gas[p] && !window.aliados?.(j, E.dono[p])).sort((x, y) => E.moscas[y[1]] - E.moscas[x[1]])[0];
  if (forte && E.moscas[forte[1]] >= 6) { if (E.gases[j] < 1) comprar(j, "gas", forte[0]); if (E.gases[j] > 0) await lancarGas(forte[0], forte[1]); }
  if (compras.length) pensar(j, `gastei açúcar: ${compras.join(", ")}. PERSONALIDADE ${persDe(j).nome}: 1 operária para cada ${persDe(j).oper} territórios, 1 caça para cada ${persDe(j).caca} (com 1 bomba cada); o resto vira soldada na fronteira. Sobrou ${E.acucar[j]} 🍬.`);
  const total = reforcoDe(j), colocados = {};
  for (let n = total; n > 0 && proprias(j).length; n--) {
    const fronteira = proprias(j).filter(t => inimigos(t).length);
    const melhor = fronteira.sort((a, b) => (ameaca(b) - E.moscas[b]) - (ameaca(a) - E.moscas[a]))[0] || proprias(j)[0];
    E.moscas[melhor]++; colocados[melhor] = (colocados[melhor] || 0) + 1;
  }
  const lista = Object.entries(colocados).map(([t, q]) => `${q} em ${MAPA[t].nome}`).join(", ");
  pensar(j, `ganhei ${total} moscas de reforço. REGRA: pôr onde os vizinhos inimigos somam mais moscas do que eu tenho → ${lista}.`);
  desenhar();
  await pausa(700);
  if (nuc && minha === partida) { sel = nuc[0]; alvo = nuc[1]; desenhar(); await lancarNuclear(nuc[0], nuc[1]); sel = alvo = null; if (minha !== partida) return; }
  // bombardeios: o caça enfraquece o vizinho mais forte ao alcance antes do ataque terrestre
  for (const de of proprias(j).filter(t => E.caca[t] > 0)) {
    if (E.fim !== null || (j === 0 && !E.auto)) break;
    const alvos = alcance(de).filter(p => podeBombardear(de, p) && !window.aliados?.(j, E.dono[p])).sort((a, b) => E.moscas[b] - E.moscas[a]);
    if (!alvos.length) continue;
    pensar(j, `caça em ${MAPA[de].nome} vê ${alvos.length} alvo(s) ao alcance. REGRA: bombardear o território com mais moscas (${MAPA[alvos[0]].nome}, ${E.moscas[alvos[0]]}).`);
    sel = de; alvo = alvos[0]; desenhar();
    if (!await bombardear(de, alvos[0]) || minha !== partida) return;
  }
  sel = alvo = null;
  for (let rodada = 0; rodada < (+$("maxAtaques").value || 3) && E.fim === null; rodada++) {
    const opcoes = [];
    for (const de of proprias(j))
      for (const para of inimigos(de))
        if (!window.aliados?.(j, E.dono[para]) && E.moscas[de] >= E.moscas[para] + persDe(j).vantagem) opcoes.push([E.moscas[de] - E.moscas[para], de, para]);
    if (!opcoes.length) break;
    opcoes.sort((a, b) => b[0] - a[0]);
    const [, de, para] = opcoes[0];
    pensar(j, `olhei ${opcoes.length} ataque(s) possíveis. PERSONALIDADE ${persDe(j).nome}: atacar com ≥${persDe(j).vantagem} moscas a mais. Melhor: ${MAPA[de].nome} (${E.moscas[de]}) → ${MAPA[para].nome} (${E.moscas[para]}), humor ${rosto(E.humor[de])}. A decisão do RESULTADO fica com o cérebro.`);
    sel = de; alvo = para; desenhar();
    await pausa(ATRASO);
    if (j === 0 && !E.auto) break;  // o jogador retomou o controle
    if (minha !== partida || !await lutar(de, para)) return;
  }
  if (rodada_vazia(j)) pensar(j, `nenhum ataque com a vantagem que minha personalidade (${persDe(j).nome}) exige. Não arrisco; só reorganizo.`);
  // leva uma sobra do interior para a fronteira
  for (const t of proprias(j)) {
    if (inimigos(t).length || E.moscas[t] < 2) continue;
    const perto = viz[t].find(v => inimigos(v).length) || sorteio(viz[t]);
    E.moscas[perto] += E.moscas[t] - 1;
    E.moscas[t] = 1;
  }
  sel = alvo = null; desenhar();
}

async function passarVez() {
  const minha = partida;
  ocupado = true; sel = alvo = null;
  for (const j of [1, 2, 3]) {
    if (E.fim !== null || !terr(j).length) continue;
    E.vez = j; desenhar();
    await computador(j);
    if (minha !== partida) return;
  }
  E.turno++; Epico.turno(E.turno); inicioDeTurno(0);
  E.vez = 0; E.fase = "reforco"; E.movidas = {}; E.treinou = false; E.usouPoder = false; E.reforco = reforcoDe(0);
  ocupado = false; desenhar();
}

/* ---------- moscas sozinhas ---------- */
async function jogarSozinhas() {
  const minha = partida;
  ocupado = true; sel = alvo = null;
  registrar("Modo sozinho: regras programadas escolhem os ataques; o cérebro decide cada batalha.");
  while (E.auto && E.fim === null) {
    for (const j of [0, 1, 2, 3]) {
      if (!E.auto || E.fim !== null || !terr(j).length) continue;
      E.vez = j; desenhar();
      await computador(j);
      if (minha !== partida) return;
    }
    E.turno++; $("turno").textContent = "Turno " + E.turno; Epico.turno(E.turno);
    await pausa(ATRASO);
    if (minha !== partida) return;
  }
  E.auto = false; E.vez = 0; E.fase = "reforco"; E.movidas = {}; E.reforco = reforcoDe(0);
  ocupado = false; nomear(); desenhar();
}

function nomear() {
  JOG[0].nome = E.auto ? "Drosófilas" : "Você";
  $("auto").textContent = E.auto ? "⏹ Parar (eu assumo o vermelho)" : "▶ Moscas jogam sozinhas";
  $("auto").style.background = E.auto ? "#e07a5f" : "#5fcf80";
  $("pausar").disabled = !E.auto;
  $("proximo").disabled = E.auto;
}

function alternarAuto() {
  if (E.auto) { E.auto = false; E.pausado = false; $("faixa").hidden = true; $("auto").textContent = "Parando após a batalha…"; return; }
  if (ocupado || E.fim !== null) return;
  E.auto = true; nomear(); jogarSozinhas();
}

async function provar(modo) {
  if (ocupado) return;
  ocupado = true; desenhar();
  const minha = partida;
  Duelo.texto("Prova: o mesmo estímulo vai para um cérebro normal e para um cérebro adulterado (uns 8 s)…");
  const r = await pedir("/prova", { modo });
  if (minha !== partida) return;
  if (r) {
    const rot = [{ titulo: "Cérebro normal", sub: "neurônios do açúcar", cor: "#3f9d6b" },
      modo === "embaralhado" ? { titulo: "Conexões embaralhadas", sub: "pesos trocados ao acaso", cor: "#d9534f" }
        : { titulo: "Entrada sorteada", sub: "outros neurônios, ao acaso", cor: "#d9534f" }];
    const fim = `Normal: ${r.a} esticadas. Adulterado: ${r.d}. A fiação é o que leva o sinal do açúcar até a tromba.`;
    const arena = Arena.mostrar(r.lados, rot);
    await Duelo.mostrar(r.lados, rot, fim);
    if (!$("arena").hidden) await arena;
  } else Duelo.texto("Não consegui falar com o cérebro. Veja se a janela do servidor está aberta.");
  if (minha === partida) { ocupado = false; desenhar(); }
}

/* ---------- jogador ---------- */
function clicar(t) {
  if (ocupado || E.fim !== null) return;
  const meu = E.dono[t] === 0;
  if (E.fase === "reforco") {
    if (meu) sel = t;
    if (meu && E.reforco > 0 && !E.vassalo[t]) { E.moscas[t]++; mudarHumor(t, .03); E.reforco--; if (!E.reforco) E.fase = "ataque"; }
  } else if (E.fase === "ataque") {
    if (meu && !E.vassalo[t]) { sel = t; alvo = null; }
    else if (sel && (viz[sel].includes(t) || (E.caca[sel] > 0 && alcance(sel).includes(t)) || (apocalipse() && E.nucleares[0] > 0 && E.dono[t] !== 0) || (E.gases[0] > 0 && E.caca[sel] > 0 && alcance(sel).includes(t)))) alvo = t;
  } else {
    if (sel && meu && viz[sel].includes(t)) {
      const livres = E.moscas[sel] - 1 - (E.movidas[sel] || 0);
      if (livres > 0) { E.moscas[sel]--; E.moscas[t]++; E.movidas[t] = (E.movidas[t] || 0) + 1; }
    } else if (meu) sel = t;
  }
  desenhar();
}

async function atacar(atehConquistar) {
  ocupado = true; desenhar();
  const de = sel, para = alvo;
  do {
    if (!await lutar(de, para)) return;
    if (atehConquistar) await pausa(400);
  } while (atehConquistar && E.fim === null && E.dono[para] !== 0 && E.moscas[de] >= 2);
  ocupado = false;
  if (E.dono[para] === 0) { sel = para; alvo = null; }
  desenhar();
}

/* ---------- tela ---------- */
const NS = "http://www.w3.org/2000/svg";
function svg(tag, atributos, pai) {
  const e = document.createElementNS(NS, tag);
  for (const k in atributos) e.setAttribute(k, atributos[k]);
  pai.append(e);
  return e;
}
const formas = {}, fichas = {};
for (const t in MAPA) {
  formas[t] = svg("path", { d: MAPA[t].d, id: t }, $("mapa"));
  formas[t].addEventListener("click", () => clicar(t));
  svg("title", {}, formas[t]).textContent = `${MAPA[t].nome} (${CONT[MAPA[t].cont][0]})`;
}
for (const par of VIZ.filter(p => p.endsWith("*"))) {
  const [a, b] = par.slice(0, -1).split("-").map(t => MAPA[t]);
  if (Math.abs(a.x - b.x) > 720) {  // rota que dá a volta no mapa
    const [o, l] = a.x < b.x ? [a, b] : [b, a];
    svg("line", { class: "rota", x1: o.x, y1: o.y, x2: 0, y2: o.y }, $("mapa"));
    svg("line", { class: "rota", x1: l.x, y1: l.y, x2: 1440, y2: l.y }, $("mapa"));
  } else svg("line", { class: "rota", x1: a.x, y1: a.y, x2: b.x, y2: b.y }, $("mapa"));
}
for (const t in MAPA) {
  const g = svg("g", { class: "ficha", transform: `translate(${MAPA[t].x},${MAPA[t].y})` }, $("mapa"));
  fichas[t] = [svg("circle", { r: 11 }, g), svg("text", {}, g), svg("text", { y: -19, style: "font-size:15px" }, g), svg("text", { y: 25, style: "font-size:11px;fill:#ffe38a" }, g)];
}
Cena.iniciar($("mapa"));
montarGuia();
const botaoAtacar = svg("g", { class: "botao-mapa" }, $("mapa"));
svg("rect", { x: -52, y: -15, width: 104, height: 30, rx: 8 }, botaoAtacar);
svg("text", {}, botaoAtacar).textContent = "⚔ ATACAR";
botaoAtacar.addEventListener("click", () => { if (!ocupado && sel && alvo) atacar(false); });

function botao(texto, acao, desligado, onde = "acoes") {
  const b = document.createElement("button");
  b.textContent = texto; b.disabled = !!desligado;
  b.addEventListener("click", acao);
  $(onde).append(b);
}

function desenhar() {
  for (const t in MAPA) {
    const cor = JOG[E.dono[t]].cor;
    formas[t].style.fill = cor + (E.vassalo[t] ? "55" : "b0");
    const pode = !ocupado && !E.vez && !E.auto && E.fim === null && (
      (E.fase === "reforco" && E.reforco > 0 && E.dono[t] === 0) ||
      (E.fase === "ataque" && !sel && E.dono[t] === 0 && !E.vassalo[t] && E.moscas[t] >= 2) ||
      (E.fase === "ataque" && sel && !alvo && E.dono[t] !== 0 && (viz[sel].includes(t) || (E.caca[sel] > 0 && alcance(sel).includes(t)))));
    formas[t].setAttribute("class", "t" + (t === sel ? " sel" : "") + (t === alvo ? " alvo" : "") + (pode ? " pode" : "") + (E.radio[t] ? " radio" : ""));
    fichas[t][0].style.fill = cor;
    fichas[t][1].textContent = E.moscas[t];
    fichas[t][2].textContent = rosto(E.humor[t]);
    fichas[t][3].textContent = (Epico.nomeDe(t) ? "🎖" : "") + (E.gas[t] ? "☣" + E.gas[t] : "") + (E.radio[t] ? "☢️" + E.radio[t] : "") + (E.vassalo[t] ? "⛓️" : "") + "🐝".repeat(Math.min(E.oper[t], 4)) + "✈️".repeat(Math.min(E.caca[t], 3));
    formas[t].querySelector("title").textContent = `${MAPA[t].nome} (${CONT[MAPA[t].cont][0]}) · humor ${Math.round(E.humor[t] * 100)}% · ${E.moscas[t]} soldadas, ${E.oper[t]} operárias, ${E.caca[t]} caças${E.vassalo[t] ? " · VASSALO de " + JOG[E.dono[t]].nome : ""}${E.radio[t] ? " · RADIOATIVO por " + E.radio[t] + " turnos" : ""}`;
  }
  const mostrarBotao = !ocupado && E.fase === "ataque" && sel && alvo && E.dono[alvo] !== 0 && viz[sel].includes(alvo) && E.moscas[sel] >= 2 && !E.auto && !E.vez && E.fim === null;
  botaoAtacar.style.display = mostrarBotao ? "" : "none";
  if (mostrarBotao) botaoAtacar.setAttribute("transform", `translate(${(MAPA[sel].x + MAPA[alvo].x) / 2},${(MAPA[sel].y + MAPA[alvo].y) / 2 - 26})`);
  $("acoes").textContent = ""; $("compras").textContent = ""; $("especiais").textContent = "";
  let texto;
  if (E.fim !== null) texto = E.fim >= 0 ? `Fim de jogo: vitória de ${JOG[E.fim].nome}.` : "Fim de jogo: seu enxame acabou.";
  else if (E.auto || E.vez) texto = `Vez das ${JOG[E.vez].nome}…`;
  else if (E.fase === "reforco") texto = `Reforço: clique nos seus territórios para colocar ${E.reforco} moscas.`;
  else if (E.fase === "ataque") {
    texto = !sel ? "Ataque: escolha um território seu com 2 moscas ou mais." :
      !alvo ? `De ${MAPA[sel].nome}: agora clique num vizinho inimigo.` :
      `${MAPA[sel].nome} ataca ${MAPA[alvo].nome}.`;
    const pode = !ocupado && sel && alvo && E.dono[alvo] !== 0 && viz[sel].includes(alvo) && E.moscas[sel] >= 2;
    botao("💣 Bombardear com caça", () => bombardear(sel, alvo), ocupado || !sel || !alvo || !podeBombardear(sel, alvo));
    botao("Atacar", () => atacar(false), !pode);
    botao("Atacar até conquistar", () => atacar(true), !pode);
    botao("Encerrar ataques", () => { E.fase = "movimento"; sel = alvo = null; desenhar(); }, ocupado);
    botao(E.treinou ? "Treinado neste turno" : "Treinar minhas moscas", treinar, ocupado || E.treinou || $("rapida").checked);
  } else {
    texto = "Movimento: escolha um território seu e clique num vizinho seu para mover 1 mosca.";
    botao("Treinar minhas moscas", treinar, ocupado || E.treinou || $("rapida").checked);
    botao("Passar a vez", passarVez, ocupado);
  }
  if (E.escolha) {
    $("acoes").textContent = "";
    texto = "Território conquistado! O que fazer com ele?";
    botao("🏴 Conquistar (incorporar)", () => E.escolha("conquistar"), false);
    botao("⛓️ Subjugar (vassalo: paga tributo, pode se rebelar)", () => E.escolha("subjugar"), false);
    botao("🕊️ Libertar (país independente, seus territórios ficam felizes)", () => E.escolha("libertar"), false);
  }
  if (E.fim === null && !E.auto && !E.vez && !E.escolha) {
    const p = E.poder[0], livre = !ocupado && !E.usouPoder;
    const meuSel = sel && E.dono[sel] === 0, inim = alvo && E.dono[alvo] !== 0 && E.dono[alvo] !== undefined;
    if (p === "propaganda") {
      botao("📣 Animar " + (meuSel ? MAPA[sel].nome : "(escolha um território seu)"), () => usarPoder(0, "animar", sel), !livre || !meuSel, "especiais");
      botao("📣 Boatos contra " + (inim ? MAPA[alvo].nome : "(escolha um alvo inimigo)"), () => usarPoder(0, "sabotar", alvo), !livre || !inim || E.dono[alvo] === 3 && false, "especiais");
    } else if (p === "espias") {
      botao("🕵️ Roubar açúcar " + (inim ? "de " + JOG[E.dono[alvo]].nome : "(escolha um alvo inimigo)"), () => usarPoder(0, "roubar", alvo), !livre || !inim, "especiais");
    }
    botao(`☣ Comprar gás (${CUSTO.gas}) · estoque ${E.gases[0]}`, () => { if (comprar(0, "gas", sel)) desenhar(); }, ocupado || E.acucar[0] < CUSTO.gas, "compras");
    botao(`☣ Soltar gás${alvo ? " em " + MAPA[alvo].nome : ""}`, () => lancarGas(sel, alvo), ocupado || !meuSel || !podeGas(sel, alvo), "especiais");
    if (apocalipse()) {
      botao(`☢ Comprar bomba nuclear (${CUSTO.nuclear}) · estoque ${E.nucleares[0]}`, () => { if (comprar(0, "nuclear", sel)) desenhar(); }, ocupado || E.acucar[0] < CUSTO.nuclear, "compras");
      const ok = !ocupado && sel && alvo && E.dono[sel] === 0 && E.dono[alvo] !== 0 && E.nucleares[0] > 0;
      const confirmando = E.confirmaNuke === alvo && alvo;
      botao(confirmando ? `☢ CONFIRMAR: destruir ${MAPA[alvo].nome}?` : `☢ Lançar nuclear${alvo ? " em " + MAPA[alvo].nome : ""}`, () => {
        if (E.confirmaNuke === alvo) { E.confirmaNuke = null; lancarNuclear(sel, alvo); }
        else { E.confirmaNuke = alvo; desenhar(); setTimeout(() => { if (E.confirmaNuke === alvo) { E.confirmaNuke = null; desenhar(); } }, 5000); }
      }, !ok, "especiais");
    }
    const dono = sel && E.dono[sel] === 0;
    const onde = dono ? ` em ${MAPA[sel].nome}` : "";
    botao(`🍬 Comprar mosca (${CUSTO.mosca})${onde}`, () => { if (comprar(0, "mosca", sel)) desenhar(); }, ocupado || !dono || E.acucar[0] < CUSTO.mosca, "compras");
    botao(`✈️ Comprar caça (${CUSTO.caca})${onde}`, () => { if (comprar(0, "caca", sel)) desenhar(); }, ocupado || !dono || E.acucar[0] < CUSTO.caca, "compras");
    botao(`💣 Comprar bomba (${CUSTO.bomba}) · estoque ${E.bombas[0]}`, () => { if (comprar(0, "bomba", sel)) desenhar(); }, ocupado || E.acucar[0] < CUSTO.bomba, "compras");
    botao(`🐝 Comprar operária (${CUSTO.operaria})${onde}`, () => { if (comprar(0, "operaria", sel)) desenhar(); }, ocupado || !dono || E.acucar[0] < CUSTO.operaria, "compras");
  }
  $("dica").textContent = dica(); $("dica").style.display = $("dica").textContent ? "" : "none";
  $("fase").textContent = texto + `  Poder: ${PODERES[E.poder[0]]}${E.usouPoder ? " (já usado)" : ""}.  Açúcar: ${E.acucar[0]} 🍬 (renda por turno: ${renda(0)}). Escolha um território seu para comprar.`;
  $("placar").textContent = "";
  JOG.forEach((j, k) => {
    if (k === 3 && !E.rebeldes) return;
    const d = document.createElement("div");
    const c = document.createElement("span");
    c.className = "cor"; c.style.background = j.cor;
    const moscas = terr(k).reduce((s, t) => s + E.moscas[t], 0);
    d.append(c, `${j.nome} [${E.poder[k] ? PODERES[E.poder[k]].split(" (")[0] : "sem poder"}${k > 0 ? ", " + persDe(k).nome : ""}]: ${terr(k).length} territórios, ${moscas} moscas, ${operarias(k)} operárias, ${cacas(k)} caças, ${E.bombas[k]} bombas, ${vassalos(k).length} vassalos,${apocalipse() ? " " + E.nucleares[k] + " ☢," : ""} ${E.acucar[k]} 🍬`);
    $("placar").append(d);
  });
  $("objetivo").textContent = E.obj[0].texto;
}

async function estado() {
  try {
    const r = await (await fetch("/status")).json();
    PARALELO = r.trabalhadores || 1;
    const n = r.trabalhadores > 1 ? `${r.cerebros}/${r.trabalhadores} cérebros em paralelo` : "cérebro";
    $("cerebro").textContent = r.pronto ? (r.cerebros < r.trabalhadores ? `${n} (montando o resto…)` : n + ": pronto") : "cérebro: montando…";
    if (!r.pronto || r.cerebros < r.trabalhadores) setTimeout(estado, 2000);
  } catch (e) {
    $("cerebro").textContent = "cérebro: desligado";
    setTimeout(estado, 3000);
  }
}
$("novo").addEventListener("click", novoJogo);
$("inicio").addEventListener("change", novoJogo);
$("poder").addEventListener("change", novoJogo);
$("apocalipse").addEventListener("change", () => { registrar(apocalipse() ? "Modo Apocalipse LIGADO: bombas nucleares liberadas." : "Modo Apocalipse desligado."); desenhar(); });
$("auto").addEventListener("click", alternarAuto);
$("abaMapa").addEventListener("click", () => aba("mapa"));
$("abaArena").addEventListener("click", () => aba("arena"));
$("provaEmb").addEventListener("click", () => provar("embaralhado"));
$("provaAle").addEventListener("click", () => provar("aleatorio"));
$("repetirDuelo").addEventListener("click", () => Duelo.repetir());
$("vel").value = "2";
novoJogo();
estado();


/* ---------- controles do topo ---------- */
$("pausar").addEventListener("click", () => {
  E.pausado = !E.pausado;
  $("pausar").textContent = E.pausado ? "▶ Retomar" : "⏸ Pausar";
  $("faixa").hidden = !E.pausado;
});
$("proximo").addEventListener("click", () => { if (!ocupado && !E.auto && E.fim === null) passarVez(); });
const alternar = (botao, painel) => $(botao).addEventListener("click", () => { $(painel).hidden = !$(painel).hidden; });
alternar("btnConfig", "config"); alternar("btnAjuda", "ajuda");
$("modoCerebro").addEventListener("change", () => { $("rapida").checked = $("modoCerebro").value === "nenhum"; desenhar(); });
$("duracao").addEventListener("change", () => registrar(`Duração do cérebro: ${$("duracao").value} ms por mosca.`));
setInterval(() => { if (E && E.turno) $("turno").textContent = "Turno " + E.turno; }, 500);
