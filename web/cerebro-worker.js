/* Um cérebro inteiro dentro do navegador: porte do nucleo.c (mesmas equações e mesma ordem a cada passo
   de 0,1 ms) e do recorte de grafo do motor.py. Não há aprendizado aqui: isso fica no jogo local. */
"use strict";
let n, mn9, acucar, outros, ini, alvo, qtd, qtdMisturada, nomes, sinal;
let v, g, livre, marca, fila, filaN, ativo, lista, semRef;
const W = 0.275, AM = Math.exp(-0.1 / 20), AG = Math.exp(-0.1 / 5), CG = (5 / 15) * (AM - AG);

function montar(d) {
  ({ n, mn9, ini, alvo, qtd, nomes } = d);
  acucar = d.acucar;
  v = new Float64Array(n); g = new Float64Array(n); livre = new Int32Array(n); marca = new Uint8Array(n);
  fila = new Int32Array(18 * n); filaN = new Int32Array(18); ativo = new Uint8Array(n); lista = new Int32Array(n);
  semRef = new Uint8Array(n);
  for (const i of acucar) semRef[i] = 1;
  let s = 1;  // controle "entrada sorteada": sempre os mesmos neurônios ao acaso
  const sorte = () => (s = s * 48271 % 2147483647) % n;
  outros = acucar.map(() => sorte());
  sinal = new Int8Array(n);
  for (let i = 0; i < n; i++) {
    let soma = 0;
    for (let k = ini[i]; k < ini[i + 1]; k++) soma += Math.sign(qtd[k]);
    sinal[i] = soma >= 0 ? 1 : -1;
  }
}

function simular(pedido) {
  const { hz, modo, dur, id, vivo } = pedido;
  let ganho = 1, limiar = -45, pesos = qtd, entradas = acucar;
  const calados = new Set();
  if (modo === "gas") ganho = 0.95;
  else if (modo === "aleatorio") entradas = outros;
  else if (modo === "embaralhado") {
    pesos = qtdMisturada = qtd.slice();
    for (let i = pesos.length - 1; i > 0; i--) { const k = Math.random() * (i + 1) | 0, t = pesos[i]; pesos[i] = pesos[k]; pesos[k] = t; }
  } else if (modo.startsWith("genes:")) { const [, a, b] = modo.split(":").map(Number); ganho = a; limiar = -45 + b; }
  else if (modo.startsWith("calar:")) for (const x of modo.slice(6).split(",")) calados.add(+x);

  v.fill(-52); g.fill(0); livre.fill(0); filaN.fill(0); marca.fill(0); ativo.fill(0);
  let na = 0;
  const chance = hz * 0.1 / 1000, chute = W * 250, ts = [], is = [], passos = Math.round(dur * 10);
  let mandados = 0;
  for (let s = 0; s < passos; s++) {
    const casa = s % 18, base = casa * n, chegam = filaN[casa], rascunho = base + chegam;
    let novos = 0;
    for (let j = 0; j < na; j++) {
      const i = lista[j], l = livre[i] <= s;
      if (l) { v[i] = -52 + (v[i] + 52) * AM + g[i] * CG; g[i] *= AG; }
      const d = l && v[i] > limiar;
      marca[i] = (d ? 1 : 0) | (!l || d ? 2 : 0);
      if (d) fila[rascunho + novos++] = i;
    }
    for (const e of entradas) if (Math.random() < chance && !(marca[e] & 2)) {
      v[e] += chute;
      if (!ativo[e]) { ativo[e] = 1; lista[na++] = e; }
    }
    for (let c = 0; c < chegam; c++) {
      const de = fila[base + c];
      if (calados.size && calados.has(de)) continue;
      for (let k = ini[de], fim = ini[de + 1]; k < fim; k++) {
        const a = alvo[k];
        if (marca[a] & 2) continue;
        g[a] += pesos[k] * W * ganho;
        if (!ativo[a]) { ativo[a] = 1; lista[na++] = a; }
      }
    }
    fila.subarray(rascunho, rascunho + novos).sort();
    for (let x = 0; x < novos; x++) {
      const i = fila[rascunho + x];
      v[i] = -52; g[i] = 0; livre[i] = s + (semRef[i] ? 0 : 22);
      fila[base + x] = i;
      ts.push(Math.round(s) / 10); is.push(i);
    }
    filaN[casa] = novos;
    if (vivo && ((s + 1) % 250 === 0 || s === passos - 1)) {
      postMessage({ id, pedaco: { t: ts.slice(mandados), i: is.slice(mandados), agora: Math.round((s + 1) / 10), dur } });
      mandados = ts.length;
    }
  }
  return { ts, is };
}

function grafo(ts, is) {
  const primeiro = new Map(), vezes = new Map();
  for (let k = 0; k < is.length; k++) {
    if (!primeiro.has(is[k])) primeiro.set(is[k], ts[k]);
    vezes.set(is[k], (vezes.get(is[k]) || 0) + 1);
  }
  // conexões entre neurônios que dispararam
  const exc = [], inib = [];
  for (const de of primeiro.keys()) for (let k = ini[de]; k < ini[de + 1]; k++) {
    const a = alvo[k];
    if (qtd[k] > 0 && vezes.has(a)) exc.push([de, a, qtd[k]]);
    else if (qtd[k] < 0) inib.push([de, a, -qtd[k]]);
  }
  const caminho = exc.filter(([de, a]) => primeiro.get(de) < primeiro.get(a)).sort((x, y) => y[2] - x[2]).slice(0, 350).map(([de, a]) => [de, a, 0]);
  const nivel = new Map(), arestas = [];
  if (primeiro.has(mn9)) {
    nivel.set(mn9, 0);
    const entram = new Map();
    for (const e of exc) (entram.get(e[1]) || entram.set(e[1], []).get(e[1])).push(e);
    let frente = [mn9];
    for (let d = 1; d < 6 && frente.length; d++) {
      const novos = [];
      for (const no of frente) {
        for (const [de, a, q] of (entram.get(no) || []).sort((x, y) => y[2] * vezes.get(y[0]) - x[2] * vezes.get(x[0])).slice(0, d === 1 ? 6 : 4)) {
          if (!nivel.has(de)) {
            if (nivel.size >= 60) continue;
            nivel.set(de, d);
            if (!acucar.includes(de)) novos.push(de);
          }
          arestas.push([de, a, q, 0]);
        }
      }
      frente = novos;
    }
  }
  const nome = (campo, i) => nomes[campo].valores[nomes[campo].de[i]];
  const nos = [...nivel].map(([id, d]) => ({
    id, nivel: d, t: primeiro.get(id), n: vezes.get(id), tipo: id === mn9 ? 3 : acucar.includes(id) ? 2 : 0,
    nome: nome("cell_type", id), classe: nome("super_class", id), subclasse: nome("cell_class", id),
    nt: nome("top_nt", id), fluxo: nome("flow", id), lado: nome("side", id), sinal: sinal[id],
  }));
  const contra = new Map();
  for (const [de, a, q] of inib) if (nivel.has(a)) contra.set(de, (contra.get(de) || 0) + q);
  let excita = 0, freia = 0;
  for (const i of primeiro.keys()) sinal[i] > 0 ? excita++ : freia++;
  const freios = [...contra].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, q]) => ({ id, sinapses: q, nome: nome("cell_type", id) }));
  return { arestas: caminho, grafo: { resumo: { excita, freia, freios }, nos, arestas } };
}

onmessage = e => {
  if (e.data.montar) { montar(e.data.montar); return postMessage({ pronto: true }); }
  const p = e.data;
  try {
    const { ts, is } = simular(p);
    const lado = { hz: p.hz, mn9: 0, mn9t: [], t: [], i: [], arestas: [], grafo: null };
    for (let k = 0; k < is.length; k++) if (is[k] === mn9) { lado.mn9++; lado.mn9t.push(ts[k]); }
    if (p.visivel) {
      lado.t = ts; lado.i = is;
      if (p.modo !== "embaralhado") Object.assign(lado, grafo(ts, is));
    } else lado.mn9t = [];
    postMessage({ id: p.id, lado, disparos: is.length });
  } catch (erro) { postMessage({ id: p.id, erro: String(erro) }); }
};
