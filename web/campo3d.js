/* Motor 3D mínimo (WebGL puro, sem bibliotecas) e os modelos do campo de batalha, todos gerados aqui. */
const Campo3D = (() => {
  /* ---------- matrizes (colunas, como o WebGL) ---------- */
  const mul = (a, b) => {
    const r = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++)
      r[c * 4 + l] = a[l] * b[c * 4] + a[4 + l] * b[c * 4 + 1] + a[8 + l] * b[c * 4 + 2] + a[12 + l] * b[c * 4 + 3];
    return r;
  };
  const perspectiva = (fov, asp, perto, longe) => {
    const f = 1 / Math.tan(fov / 2), n = 1 / (perto - longe);
    return new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (longe + perto) * n, -1, 0, 0, 2 * longe * perto * n, 0]);
  };
  const norm = v => { const n = Math.hypot(...v) || 1; return v.map(x => x / n); };
  const vet = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const olhar = (olho, alvo) => {
    const z = norm(olho.map((v, k) => v - alvo[k])), x = norm(vet([0, 1, 0], z)), y = vet(z, x);
    const p = e => -(e[0] * olho[0] + e[1] * olho[1] + e[2] * olho[2]);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, p(x), p(y), p(z), 1]);
  };
  /* posição, guinada (em torno de y), arfagem (x), rolagem (z) e escala */
  const modelo = (p, ry = 0, rx = 0, rz = 0, s = 1) => {
    const [sx, sy, sz] = Array.isArray(s) ? s : [s, s, s];
    const cy = Math.cos(ry), ny = Math.sin(ry), cx = Math.cos(rx), nx = Math.sin(rx), cz = Math.cos(rz), nz = Math.sin(rz);
    return new Float32Array([
      (cy * cz + ny * nx * nz) * sx, (cx * nz) * sx, (-ny * cz + cy * nx * nz) * sx, 0,
      (-cy * nz + ny * nx * cz) * sy, (cx * cz) * sy, (ny * nz + cy * nx * cz) * sy, 0,
      (ny * cx) * sz, (-nx) * sz, (cy * cx) * sz, 0,
      p[0], p[1], p[2], 1]);
  };

  /* ---------- construtor de malhas: triângulos com posição, normal e cor ---------- */
  function malha() {
    const d = [];
    const tri = (a, b, c, cor) => {
      const n = norm(vet(b.map((v, k) => v - a[k]), c.map((v, k) => v - a[k])));
      for (const p of [a, b, c]) d.push(...p, ...n, ...cor);
    };
    const quad = (a, b, c, e, cor) => { tri(a, b, c, cor); tri(a, c, e, cor); };
    /* elipsoide; `pintar` permite listras */
    const bola = (centro, r, cor, seg = 10, pintar = null) => {
      const aneis = Math.max(5, seg - 2);
      const p = (i, j) => {
        const t = Math.PI * i / aneis, f = 2 * Math.PI * j / seg;
        return [centro[0] + r[0] * Math.sin(t) * Math.cos(f), centro[1] + r[1] * Math.cos(t), centro[2] + r[2] * Math.sin(t) * Math.sin(f)];
      };
      for (let i = 0; i < aneis; i++) for (let j = 0; j < seg; j++) {
        const c = pintar ? pintar(i, j) : cor;
        const a = p(i, j), b = p(i, j + 1), e = p(i + 1, j + 1), g = p(i + 1, j);
        if (i > 0) tri(a, b, e, c);
        if (i < aneis - 1) tri(a, e, g, c);
      }
    };
    /* tronco de cone entre dois pontos: pernas, troncos, mísseis */
    const tubo = (a, b, r1, r2, cor, seg = 5) => {
      const e = norm(b.map((v, k) => v - a[k]));
      const u = norm(vet(e, Math.abs(e[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), v = vet(e, u);
      const anel = (c, r, j) => { const f = 2 * Math.PI * j / seg; return c.map((x, k) => x + r * (u[k] * Math.cos(f) + v[k] * Math.sin(f))); };
      for (let j = 0; j < seg; j++) {
        quad(anel(a, r1, j), anel(a, r1, j + 1), anel(b, r2, j + 1), anel(b, r2, j), cor);
        if (r2 > .001) tri(b, anel(b, r2, j), anel(b, r2, j + 1), cor);
      }
    };
    return { d, tri, quad, bola, tubo };
  }

  /* ---------- modelos ---------- */
  const rgb = hex => [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16) / 255);
  const PRETO = [.07, .06, .06], PELO = [.34, .25, .13], OLHO = [.78, .07, .05], METAL = [.55, .6, .66];

  /* mosca olhando para +z, com capacete e faixa na cor do enxame */
  function corpoMosca(cor) {
    const m = malha(), time = rgb(cor);
    m.bola([0, 0, 0], [.42, .4, .52], PELO);                                   // tórax
    m.bola([0, .02, -.86], [.45, .41, .66], PELO, 14, i => i % 3 === 2 ? PRETO : [.62, .45, .18]);  // abdômen listrado
    m.bola([0, .06, .62], [.33, .3, .27], PELO);                               // cabeça
    for (const s of [-1, 1]) {
      m.bola([s * .25, .13, .68], [.19, .24, .2], OLHO, 12, (i, j) => (i + j) % 2 ? OLHO : [.55, .03, .03]);
      m.tubo([s * .1, .2, .85], [s * .2, .5, 1.05], .025, .012, PRETO);        // antenas
      for (const [z, dz] of [[.3, .35], [0, 0], [-.3, -.4]]) {                  // pernas
        const joelho = [s * .7, -.25, z + dz];
        m.tubo([s * .3, -.25, z], joelho, .05, .04, PRETO);
        m.tubo(joelho, [s * .82, -.72, z + dz * 1.5], .04, .018, PRETO);
      }
    }
    m.bola([0, .31, .6], [.3, .17, .27], time, 10);                             // capacete
    m.tubo([0, .42, .6], [0, .66, .48], .05, 0, time);
    m.tubo([0, 0, .18], [0, 0, -.06], .445, .445, time, 12);                    // faixa no tórax
    m.tubo([0, -.1, .8], [0, -.42, 1.02], .07, .05, [.3, .14, .1]);             // tromba
    m.bola([0, -.45, 1.04], [.09, .07, .09], [.5, .22, .18], 6);
    return m.d;
  }
  /* o que a própria mosca vê de si: a ponta da tromba */
  function tromba() {
    const m = malha();
    m.tubo([0, -.34, .25], [0, -.2, .62], .05, .032, [.3, .14, .1], 7);
    m.bola([0, -.19, .65], [.055, .042, .055], [.5, .22, .18], 8);
    return m.d;
  }
  function asa(lado) {
    const m = malha(), c = [.72, .84, .95];
    const borda = [[0, 0, 0], [.55, 0, .16], [1.15, 0, -.1], [1.45, 0, -.55], [1.2, 0, -.82], [.55, 0, -.55]].map(p => [p[0] * lado, p[1], p[2]]);
    for (let k = 1; k < borda.length - 1; k++) m.tri(borda[0], borda[k], borda[k + 1], c);
    for (const k of [2, 3, 4]) m.tubo(borda[0], borda[k], .014, .008, [.25, .3, .35], 3);  // nervuras
    return m.d;
  }
  function caca(cor) {
    const m = malha(), t = rgb(cor);
    m.tubo([0, 0, -1.6], [0, 0, .9], .26, .32, METAL, 8);
    m.tubo([0, 0, .9], [0, 0, 1.9], .32, 0, METAL, 8);
    m.bola([0, .25, .55], [.18, .16, .42], [.2, .5, .7]);
    for (const s of [-1, 1]) {
      m.tri([s * .25, 0, .4], [s * 1.8, 0, -.9], [s * .25, 0, -.8], t);
      m.tri([s * .2, 0, -1.1], [s * .85, 0, -1.75], [s * .2, 0, -1.6], t);
    }
    m.tri([0, .2, -.9], [0, 1.0, -1.7], [0, .2, -1.6], t);
    return m.d;
  }
  function colmeia(cor) {
    const m = malha(), t = rgb(cor);
    [[0, 2.6], [1, 3], [2, 2.8], [3, 2.2], [4, 1.3]].forEach(([k, r]) =>
      m.tubo([0, k * .9, 0], [0, (k + 1) * .9, 0], r, r * .86, k % 2 ? [.85, .62, .18] : [.93, .72, .26], 6));
    m.bola([0, 1, 2.6], [.7, .9, .4], PRETO);
    m.tubo([0, 4.4, 0], [0, 8, 0], .08, .08, PRETO);
    m.quad([0, 8, 0], [2.6, 7.6, 0], [2.6, 6.4, 0], [0, 6.6, 0], t);
    return m.d;
  }
  function cubo() {                                                              // o torrão de açúcar em disputa
    const m = malha(), v = (x, y, z) => [x * 1.1, y * 1.1 + 1.1, z * 1.1];
    const faces = [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]],
      [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]];
    faces.forEach((f, k) => m.quad(...f.map(p => v(...p)), k === 4 ? [1, 1, 1] : [.86, .88, .92]));
    return m.d;
  }
  function esfera(cor, seg = 8) { const m = malha(); m.bola([0, 0, 0], [1, 1, 1], cor, seg); return m.d; }
  function anel() {
    const m = malha(), c = [1, .9, .5];
    for (let k = 0; k < 32; k++) {
      const p = (r, j) => [r * Math.cos(j / 32 * 6.2832), 0, r * Math.sin(j / 32 * 6.2832)];
      m.quad(p(1, k), p(1, k + 1), p(.82, k + 1), p(.82, k), c);
    }
    return m.d;
  }

  /* terreno e vegetação próprios de cada território */
  const BIOMAS = {
    neve: { chao: [[.82, .87, .92], [.95, .97, 1]], ceu: [.62, .72, .84], planta: "pinheiro", relevo: 3.5 },
    deserto: { chao: [[.78, .62, .36], [.9, .76, .48]], ceu: [.95, .76, .52], planta: "cacto", relevo: 2.4 },
    selva: { chao: [[.14, .36, .14], [.3, .52, .2]], ceu: [.55, .74, .82], planta: "cogumelo", relevo: 2.8 },
    campo: { chao: [[.3, .48, .18], [.55, .62, .25]], ceu: [.58, .75, .93], planta: "flor", relevo: 2.2 },
  };
  function sorteador(semente) {
    let s = [...semente].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  }
  function cenario(semente, nomeBioma) {
    const b = BIOMAS[nomeBioma], r = sorteador(semente), fase = [r() * 9, r() * 9, r() * 9];
    const altura = (x, z) => {
      const meio = Math.min(1, Math.abs(z) / 45 + Math.abs(x) / 70);             // o centro, onde se luta, é mais plano
      return b.relevo * (.25 + meio) * (Math.sin(x * .09 + fase[0]) * Math.cos(z * .07 + fase[1]) * 1.4 + Math.sin((x + z) * .21 + fase[2]) * .45);
    };
    const m = malha(), L = 150, N = 90, p = (i, j) => { const x = -L + 2 * L * i / N, z = -L + 2 * L * j / N; return [x, altura(x, z), z]; };
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const t = r(), cor = b.chao[0].map((v, k) => v + (b.chao[1][k] - v) * t);
      m.quad(p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j), cor);
    }
    for (let k = 0; k < 170; k++) {
      const x = (r() - .5) * 220, z = (r() - .5) * 220, y = altura(x, z), t = .7 + r() * 1.6;
      if (Math.abs(x) < 9 && Math.abs(z) < 36) continue;
      if (r() < .25) { m.bola([x, y + .2 * t, z], [t, t * .7, t * .9], [.45, .43, .42], 6); continue; }
      if (b.planta === "pinheiro") { m.tubo([x, y, z], [x, y + t, z], .3, .3, [.35, .22, .12]); for (let a = 0; a < 3; a++) m.tubo([x, y + t * (1 + a * .9), z], [x, y + t * (2.4 + a * .9), z], t * (1.3 - a * .3), 0, [.16, .38, .3], 7); }
      else if (b.planta === "cacto") { m.tubo([x, y, z], [x, y + 3 * t, z], .45 * t, .4 * t, [.22, .48, .22], 7); m.tubo([x, y + 1.4 * t, z], [x + t, y + 2.2 * t, z], .25 * t, .2 * t, [.22, .48, .22]); }
      else if (b.planta === "cogumelo") { m.tubo([x, y, z], [x, y + 3 * t, z], .45 * t, .3 * t, [.85, .8, .68], 7); m.bola([x, y + 3 * t, z], [2 * t, t, 2 * t], r() < .5 ? [.75, .15, .12] : [.45, .2, .6], 9); }
      else {
        m.tubo([x, y, z], [x, y + 2.5 * t, z], .12, .1, [.2, .45, .15], 4);
        const cor = [[.95, .35, .45], [1, .85, .25], [.6, .5, .95], [1, 1, 1]][Math.floor(r() * 4)];
        for (let a = 0; a < 6; a++) m.bola([x + Math.cos(a) * .6 * t, y + 2.5 * t, z + Math.sin(a) * .6 * t], [.45 * t, .12 * t, .45 * t], cor, 5);
        m.bola([x, y + 2.6 * t, z], [.35 * t, .25 * t, .35 * t], [.95, .7, .1], 6);
      }
    }
    return { dados: m.d, altura, ceu: b.ceu };
  }

  /* ---------- tropas e construções ---------- */
  function besouro(cor) {
    const m = malha(), t = rgb(cor), casco = [.18, .24, .2];
    m.bola([0, .55, -.2], [.85, .55, 1.15], casco, 14, (i, j) => j % 7 === 0 ? t : casco);
    m.bola([0, .45, 1.0], [.45, .34, .4], [.12, .14, .13], 10);
    m.tubo([0, .7, 1.2], [0, 1.5, 2.1], .14, .02, t, 7);                        // chifre
    for (const s of [-1, 1]) for (const z of [-.8, 0, .75]) { m.tubo([s * .5, .4, z], [s * 1.15, .55, z], .1, .08, PRETO); m.tubo([s * 1.15, .55, z], [s * 1.35, 0, z + .15], .08, .04, PRETO); }
    return m.d;
  }
  function artilharia(cor) {
    const m = malha(), t = rgb(cor), madeira = [.42, .28, .14];
    for (const s of [-1, 1]) m.tubo([s * .55, .5, 0], [s * .85, .5, 0], .5, .5, PRETO, 10);
    m.tubo([-.7, .5, 0], [.7, .5, 0], .12, .12, madeira);
    m.tubo([0, .6, -.5], [0, 1.45, 1.3], .34, .22, t, 9);
    m.bola([0, .6, -.5], [.36, .36, .36], METAL, 8);
    m.tubo([0, .45, -.2], [0, 0, -1.5], .1, .08, madeira);
    return m.d;
  }
  function trincheira(cor) {
    const m = malha(), t = rgb(cor);
    for (let k = -6; k <= 6; k++) {
      m.bola([k * .95, .28, Math.abs(k) * -.08], [.55, .32, .36], [.62, .52, .34], 7);
      if (k % 2) m.bola([k * .95 + .45, .74, Math.abs(k) * -.08], [.52, .28, .34], [.55, .46, .3], 7);
      if (k % 4 === 0) { m.tubo([k * .95, .3, .3], [k * .95, 1.9, .3], .06, .05, PRETO, 4); m.tri([k * .95, 1.9, .3], [k * .95 + .8, 1.65, .3], [k * .95, 1.4, .3], t); }
    }
    return m.d;
  }
  function medica() {
    const m = malha(), branco = [.95, .96, .98], cruz = [.85, .08, .08];
    m.tubo([0, 0, 0], [0, 1.3, 0], 1.3, 0, branco, 8);
    m.tubo([0, 0, 0], [0, .5, 0], 1.0, .9, branco, 8);
    m.quad([-.14, 1.5, 0], [.14, 1.5, 0], [.14, 2.3, 0], [-.14, 2.3, 0], cruz);
    m.quad([-.4, 1.76, .01], [.4, 1.76, .01], [.4, 2.04, .01], [-.4, 2.04, .01], cruz);
    return m.d;
  }
  function casa(cor) {
    const m = malha(), t = rgb(cor), cera = [.9, .72, .34];
    m.tubo([0, 0, 0], [0, 1.2, 0], 1.0, 1.0, cera, 6);
    m.tubo([0, 1.2, 0], [0, 2.2, 0], 1.25, 0, t, 6);
    m.bola([0, .45, .95], [.28, .45, .12], PRETO, 7);
    for (const s of [-1, 1]) m.bola([s * .7, .75, .65], [.14, .14, .08], [1, .95, .6], 6);
    return m.d;
  }
  function lago(cor) {
    const m = malha();
    for (let k = 0; k < 24; k++) {
      const p = j => [Math.cos(j / 24 * 6.2832) * (1 + .18 * Math.sin(j * 1.7)), 0, Math.sin(j / 24 * 6.2832) * (1 + .18 * Math.cos(j * 2.3))];
      m.tri([0, 0, 0], p(k), p(k + 1), cor);
    }
    return m.d;
  }
  function disco() { const m = malha(); for (let k = 0; k < 14; k++) { const p = j => [Math.cos(j / 14 * 6.2832), 0, Math.sin(j / 14 * 6.2832)]; m.tri([0, 0, 0], p(k), p(k + 1), [0, 0, 0]); } return m.d; }

  return { mul, perspectiva, olhar, modelo, norm, besouro, artilharia, trincheira, medica, casa, lago, disco, corpoMosca, tromba, asa, caca, colmeia, cubo, esfera, anel, cenario, rgb, sorteador };
})();
