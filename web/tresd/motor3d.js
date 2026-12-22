// Motor 3D pequeno em WebGL2: nós, malhas, sombra do sol, neblina e um leitor de GLB. Sem bibliotecas.
"use strict";
const M4 = {
  ident: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
  mul(a, b, o = new Float32Array(16)) {
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  },
  // posição, rotação (ordem Y, X, Z) e escala
  compor(p, r, s, o = new Float32Array(16)) {
    const cx = Math.cos(r[0]), sx = Math.sin(r[0]), cy = Math.cos(r[1]), sy = Math.sin(r[1]), cz = Math.cos(r[2]), sz = Math.sin(r[2]);
    o[0] = (cy * cz + sy * sx * sz) * s[0]; o[1] = cx * sz * s[0]; o[2] = (-sy * cz + cy * sx * sz) * s[0]; o[3] = 0;
    o[4] = (-cy * sz + sy * sx * cz) * s[1]; o[5] = cx * cz * s[1]; o[6] = (sy * sz + cy * sx * cz) * s[1]; o[7] = 0;
    o[8] = sy * cx * s[2]; o[9] = -sx * s[2]; o[10] = cy * cx * s[2]; o[11] = 0;
    o[12] = p[0]; o[13] = p[1]; o[14] = p[2]; o[15] = 1;
    return o;
  },
  perspectiva(fov, asp, n, f) {
    const t = 1 / Math.tan(fov / 2);
    return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
  },
  orto(w, n, f) { return new Float32Array([1 / w, 0, 0, 0, 0, 1 / w, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]); },
  olhar(olho, alvo) {
    let zx = olho[0] - alvo[0], zy = olho[1] - alvo[1], zz = olho[2] - alvo[2];
    let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
    let xx = zz, xz = -zx; l = Math.hypot(xx, xz) || 1; xx /= l; xz /= l;
    const yx = zy * xz, yy = zz * xx - zx * xz, yz = -zy * xx;
    return new Float32Array([xx, yx, zx, 0, 0, yy, zy, 0, xz, yz, zz, 0,
      -(xx * olho[0] + xz * olho[2]), -(yx * olho[0] + yy * olho[1] + yz * olho[2]), -(zx * olho[0] + zy * olho[1] + zz * olho[2]), 1]);
  },
};

const hex = (c, a = 1) => {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, a];
};
const misturar = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

class No {
  constructor(malha = null, cor = [1, 1, 1, 1]) {
    this.malha = malha; this.cor = cor.slice(); this.p = [0, 0, 0]; this.r = [0, 0, 0]; this.s = [1, 1, 1];
    this.filhos = []; this.visivel = true; this.luz = 1; this.tex = null; this.m = M4.ident();
  }
  add(n) { this.filhos.push(n); n.pai = this; return n; }
  tirar() { if (this.pai) { const f = this.pai.filhos, i = f.indexOf(this); if (i >= 0) f.splice(i, 1); this.pai = null; } this.morto = true; }
  esvaziar() { for (const f of this.filhos) { f.pai = null; f.morto = true; } this.filhos.length = 0; }
  pos(x, y, z) { this.p[0] = x; this.p[1] = y; this.p[2] = z; return this; }
  esc(x, y = x, z = x) { this.s[0] = x; this.s[1] = y; this.s[2] = z; return this; }
  rot(x, y, z) { this.r[0] = x; this.r[1] = y; this.r[2] = z; return this; }
}

const VS = `#version 300 es
in vec3 aP; in vec3 aN; in vec2 aU; in vec3 aC;
uniform mat4 uM, uVP, uSombraVP;
out vec3 vN; out vec2 vU; out vec3 vC; out vec4 vS; out float vD;
void main(){
  vec4 w = uM * vec4(aP, 1.0);
  vN = mat3(uM) * aN; vU = aU; vC = aC; vS = uSombraVP * w;
  gl_Position = uVP * w; vD = gl_Position.w;
}`;
const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vN; in vec2 vU; in vec3 vC; in vec4 vS; in float vD;
uniform vec4 uCor; uniform sampler2D uTex; uniform sampler2DShadow uSombra;
uniform vec3 uSol, uCorSol, uAmb, uNeblina; uniform float uUsaTex, uLuz, uDens, uTemSombra;
out vec4 o;
void main(){
  vec3 base = uCor.rgb * vC;
  if (uUsaTex > 0.5) base *= texture(uTex, vU).rgb;
  vec3 n = normalize(vN);
  float d = max(dot(n, uSol), 0.0), s = 1.0;
  vec3 p = vS.xyz / vS.w * 0.5 + 0.5;
  if (uTemSombra > 0.5 && p.x > 0.0 && p.x < 1.0 && p.y > 0.0 && p.y < 1.0 && p.z < 1.0) {
    s = 0.0; float t = 1.0 / 1536.0;
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) s += texture(uSombra, vec3(p.xy + vec2(i, j) * t, p.z - 0.0025));
    s /= 9.0;
  }
  vec3 luz = uAmb * (0.75 + 0.25 * n.y) + uCorSol * d * s;
  vec3 c = mix(base, base * luz, uLuz);
  float f = 1.0 - exp(-max(vD - 9.0, 0.0) * uDens);
  o = vec4(mix(c, uNeblina, f), uCor.a);
}`;
const VS2 = `#version 300 es
in vec3 aP; uniform mat4 uM, uVP; void main(){ gl_Position = uVP * uM * vec4(aP, 1.0); }`;
const FS2 = `#version 300 es
precision mediump float; void main(){}`;

const VSCEU = `#version 300 es
out vec2 vQ; void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0; vQ = p; gl_Position = vec4(p, 0.0, 1.0); }`;
const FSCEU = `#version 300 es
precision highp float; in vec2 vQ; uniform sampler2D uA, uB; uniform float uT; uniform vec3 uF, uR, uU, uTom; out vec4 o;
void main(){
  vec3 d = normalize(uF + uR * vQ.x + uU * vQ.y);
  // o céu da foto, subido um pouco para o horizonte aparecer mesmo olhando de cima
  float alto = clamp(d.y + 0.45, 0.02, 1.0);
  vec2 uv = vec2(atan(d.z, d.x) / 6.2831853 + 0.5, acos(alto) / 3.14159265);
  o = vec4(mix(texture(uA, uv).rgb, texture(uB, uv).rgb, uT) * uTom, 1.0);
}`;

// lê um arquivo .hdr (Radiance RGBE) e devolve a imagem, a direção do sol e a cor média do céu
async function lerHDR(url) {
  const b = new Uint8Array(await (await fetch(url)).arrayBuffer());
  let p = 0;
  const linha = () => { let s = ""; while (b[p] !== 10) s += String.fromCharCode(b[p++]); p++; return s; };
  while (linha() !== "");
  const [, h, , w] = linha().split(" ").map((v, i) => i % 2 ? +v : v);
  const img = new Uint8Array(w * h * 4), fila = new Uint8Array(w * 4), media = [0, 0, 0];
  let pico = 0, sol = [0, 1, 0], n = 0;
  for (let y = 0; y < h; y++) {
    p += 4;
    for (let c = 0; c < 4; c++) for (let x = 0; x < w;) {
      let q = b[p++];
      if (q > 128) { const v = b[p++]; for (q -= 128; q--;) fila[c * w + x++] = v; }
      else while (q--) fila[c * w + x++] = b[p++];
    }
    for (let x = 0; x < w; x++) {
      const k = fila[3 * w + x] ? Math.pow(2, fila[3 * w + x] - 136) : 0;
      const rgb = [fila[x] * k, fila[w + x] * k, fila[2 * w + x] * k], i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) img[i + c] = 255 * Math.pow(1 - Math.exp(-rgb[c] * 1.1), 1 / 2.2);
      img[i + 3] = 255;
      if (y < h / 2 && !(x % 4)) {
        const l = rgb[0] + rgb[1] + rgb[2];
        for (let c = 0; c < 3; c++) media[c] += Math.min(rgb[c], 4);
        n++;
        if (l > pico) {
          pico = l;
          const t = (x / w - .5) * 6.2831853, f = y / h * Math.PI;
          sol = [Math.cos(t) * Math.sin(f), Math.cos(f), Math.sin(t) * Math.sin(f)];
        }
      }
    }
  }
  return { w, h, img, sol, media: media.map(v => v / n) };
}

class Motor {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext("webgl2", { antialias: true, preserveDrawingBuffer: true });
    if (!gl) throw new Error("sem WebGL2");
    this.prog = this._programa(VS, FS); this.prog2 = this._programa(VS2, FS2);
    this.u = {};
    for (const n of ["uM", "uVP", "uSombraVP", "uCor", "uTex", "uSombra", "uSol", "uCorSol", "uAmb", "uNeblina", "uUsaTex", "uLuz", "uDens", "uTemSombra"])
      this.u[n] = gl.getUniformLocation(this.prog, n);
    this.u2 = { uM: gl.getUniformLocation(this.prog2, "uM"), uVP: gl.getUniformLocation(this.prog2, "uVP") };
    // mapa de sombra
    this.sombraTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.sombraTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 1536, 1536, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.sombraFB = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sombraFB);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.sombraTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0);
    this.ceu = hex("#a9c8e0"); this.sol = [0.45, 0.78, 0.43]; this.corSol = [0.78, 0.72, 0.6]; this.amb = [0.52, 0.55, 0.62];
    this.dens = 0.022;
    this.texturas = {};
    this.progCeu = this._programa(VSCEU, FSCEU);
    this.uc = {};
    for (const n of ["uA", "uB", "uT", "uF", "uR", "uU", "uTom"]) this.uc[n] = gl.getUniformLocation(this.progCeu, n);
    this.ceus = {}; this.ceuAtual = "dia"; this.ceuAnterior = "dia"; this.mistura = 1; this.tom = [1, 1, 1];
    this.vazio = gl.createVertexArray();
  }
  _programa(v, f) {
    const gl = this.gl, p = gl.createProgram();
    for (const [tipo, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    ["aP", "aN", "aU", "aC"].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }
  // g = {p:[], n:[], u:[], c:[], i:[]}
  malha(g) {
    const gl = this.gl, vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const nv = g.p.length / 3;
    [[g.p, 3], [g.n, 3], [g.u && g.u.length ? g.u : new Float32Array(nv * 2), 2], [g.c && g.c.length ? g.c : new Float32Array(nv * 3).fill(1), 3]]
      .forEach(([dados, n], i) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dados), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0);
      });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(g.i), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, n: g.i.length };
  }
  // carrega os céus de Poly Haven; cada um traz a direção do sol e a cor da luz do ambiente
  async carregarCeus(lista) {
    const gl = this.gl;
    for (const [nome, url] of Object.entries(lista)) {
      const h = await lerHDR(url), t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, h.w, h.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, h.img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const m = h.media, forte = Math.max(...m) || 1;
      this.ceus[nome] = { t, sol: h.sol, amb: m.map(v => .3 + .32 * v / forte) };
    }
  }
  // troca de céu aos poucos; `tom` escurece ou tinge (inverno nuclear, radiação)
  clima(nome, tom, forcaSol, dt) {
    const c = this.ceus[nome];
    if (!c) return;
    if (nome !== this.ceuAtual && this.mistura >= 1) { this.ceuAnterior = this.ceuAtual; this.ceuAtual = nome; this.mistura = 0; }
    this.mistura = Math.min(1, this.mistura + dt * .5);
    const k = Math.min(1, dt), alvo = this.ceus[this.ceuAtual];
    this.tom = misturar(this.tom, tom, k);
    const s = [alvo.sol[0], Math.max(.55, alvo.sol[1]), alvo.sol[2]], l = Math.hypot(...s);
    const dir = misturar(this.sol, s.map(v => v / l), k), l2 = Math.hypot(...dir);
    this.sol = dir.map(v => v / l2);
    const corSol = { dia: [.66, .6, .48], nublado: [.34, .35, .38], tarde: [.9, .56, .34] }[this.ceuAtual];
    this.corSol = misturar(this.corSol, corSol.map((v, i) => v * forcaSol * tom[i]), k);
    this.amb = misturar(this.amb, alvo.amb.map((v, i) => v * tom[i] * 1.05), k);
    const nevoa = { dia: [.68, .77, .86], nublado: [.6, .62, .66], tarde: [.78, .62, .54] }[this.ceuAtual];
    this.ceu = misturar(this.ceu, [...nevoa.map((v, i) => v * tom[i]), 1], k);
  }
  textura(url, repetir = false) {
    if (this.texturas[url]) return this.texturas[url];
    const gl = this.gl, t = this.texturas[url] = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([200, 200, 200, 255]));
    const img = new Image();
    img.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      if (repetir) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, repetir ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    };
    img.src = url;
    return t;
  }
  // um arquivo GLB vira uma malha só, com a caixa que a envolve
  async glb(url) {
    const buf = await (await fetch(url)).arrayBuffer(), dv = new DataView(buf);
    const nj = dv.getUint32(12, true);
    const j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, nj)));
    const bin = 20 + nj + 8;
    const ler = k => {
      const a = j.accessors[k], v = j.bufferViews[a.bufferView];
      const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
      const T = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType];
      const passo = v.byteStride || comps * T.BYTES_PER_ELEMENT, ini = bin + (v.byteOffset || 0) + (a.byteOffset || 0);
      const out = new Array(a.count * comps);
      for (let e = 0; e < a.count; e++) {
        const fatia = new T(buf.slice(ini + e * passo, ini + e * passo + comps * T.BYTES_PER_ELEMENT));
        for (let c = 0; c < comps; c++) out[e * comps + c] = fatia[c];
      }
      return out;
    };
    const g = { p: [], n: [], u: [], c: [], i: [] };
    let tex = null;
    const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
    const andar = (k, pai) => {
      const no = j.nodes[k];
      let m = no.matrix ? new Float32Array(no.matrix) : M4.ident();
      if (!no.matrix) {
        const [x, y, z, w] = no.rotation || [0, 0, 0, 1], s = no.scale || [1, 1, 1], t = no.translation || [0, 0, 0];
        m = new Float32Array([(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0,
          2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
          2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1]);
      }
      m = M4.mul(pai, m);
      if (no.mesh !== undefined) for (const prim of j.meshes[no.mesh].primitives) {
        const p = ler(prim.attributes.POSITION), n = ler(prim.attributes.NORMAL);
        const u = prim.attributes.TEXCOORD_0 !== undefined ? ler(prim.attributes.TEXCOORD_0) : null;
        const mat = j.materials?.[prim.material]?.pbrMetallicRoughness || {};
        if (mat.baseColorTexture) {
          const img = j.images[j.textures[mat.baseColorTexture.index].source];
          if (img.uri) tex = url.slice(0, url.lastIndexOf("/") + 1) + img.uri;
        }
        const fator = mat.baseColorFactor || [1, 1, 1, 1];
        const base = g.p.length / 3;
        for (let v = 0; v < p.length; v += 3) {
          for (let e = 0; e < 3; e++) {
            const q = m[e] * p[v] + m[4 + e] * p[v + 1] + m[8 + e] * p[v + 2] + m[12 + e];
            g.p.push(q); min[e] = Math.min(min[e], q); max[e] = Math.max(max[e], q);
            g.n.push(m[e] * n[v] + m[4 + e] * n[v + 1] + m[8 + e] * n[v + 2]);
          }
          g.u.push(u ? u[v / 3 * 2] : 0, u ? u[v / 3 * 2 + 1] : 0);
          g.c.push(fator[0] ** .45, fator[1] ** .45, fator[2] ** .45);
        }
        for (const i of prim.indices !== undefined ? ler(prim.indices) : [...Array(p.length / 3).keys()]) g.i.push(base + i);
      }
      for (const f of no.children || []) andar(f, m);
    };
    for (const k of j.scenes[j.scene || 0].nodes) andar(k, M4.ident());
    return { malha: this.malha(g), tex: tex && this.textura(tex), min, max };
  }

  _achatar(no, pai, lista) {
    if (!no.visivel) return;
    M4.compor(no.p, no.r, no.s, this._tmp || (this._tmp = M4.ident()));
    M4.mul(pai, this._tmp, no.m);
    if (no.malha) lista.push(no);
    for (const f of no.filhos) this._achatar(f, no.m, lista);
  }
  // cam = {olho, alvo, fov}; area = [x, y, w, h] em pixels do canvas
  desenhar(raiz, cam, area, comSombra = true, comCeu = false) {
    const gl = this.gl, lista = [];
    this._achatar(raiz, M4.ident(), lista);
    gl.enable(gl.DEPTH_TEST);
    const [sx, sy, sz] = this.sol;
    const svp = M4.mul(M4.orto(9.5, 1, 60), M4.olhar([sx * 25, sy * 25, sz * 25], [0, 0, 0]));
    if (comSombra) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sombraFB);
      gl.viewport(0, 0, 1536, 1536); gl.disable(gl.SCISSOR_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(this.prog2); gl.uniformMatrix4fv(this.u2.uVP, false, svp);
      for (const n of lista) if (n.cor[3] >= 1 && n.luz > .5 && !n.semSombra) {
        gl.uniformMatrix4fv(this.u2.uM, false, n.m); gl.bindVertexArray(n.malha.vao); gl.drawElements(gl.TRIANGLES, n.malha.n, gl.UNSIGNED_INT, 0);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    const [x, y, w, h] = area;
    gl.viewport(x, y, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, w, h);
    gl.clearColor(this.ceu[0], this.ceu[1], this.ceu[2], 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const vp = this.vp = M4.mul(M4.perspectiva(cam.fov || .75, w / h, .2, 120), M4.olhar(cam.olho, cam.alvo));
    if (comCeu && this.ceus[this.ceuAtual]) {
      const V = M4.olhar(cam.olho, cam.alvo), t = Math.tan((cam.fov || .75) / 2);
      gl.useProgram(this.progCeu); gl.disable(gl.DEPTH_TEST);
      gl.uniform3f(this.uc.uF, -V[2], -V[6], -V[10]);
      gl.uniform3f(this.uc.uR, V[0] * t * w / h, V[4] * t * w / h, V[8] * t * w / h);
      gl.uniform3f(this.uc.uU, V[1] * t, V[5] * t, V[9] * t);
      gl.uniform3fv(this.uc.uTom, this.tom); gl.uniform1f(this.uc.uT, this.mistura);
      gl.uniform1i(this.uc.uA, 0); gl.uniform1i(this.uc.uB, 2);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.ceus[this.ceuAtual].t);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.ceus[this.ceuAnterior].t);
      gl.bindVertexArray(this.vazio); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
    }
    gl.useProgram(this.prog);
    const u = this.u;
    gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniformMatrix4fv(u.uSombraVP, false, svp);
    gl.uniform3fv(u.uSol, this.sol); gl.uniform3fv(u.uCorSol, this.corSol); gl.uniform3fv(u.uAmb, this.amb);
    gl.uniform3fv(u.uNeblina, this.ceu.slice(0, 3)); gl.uniform1f(u.uDens, this.dens);
    gl.uniform1i(u.uTex, 0); gl.uniform1i(u.uSombra, 1); gl.uniform1f(u.uTemSombra, comSombra ? 1 : 0);
    const um = n => {
      gl.uniformMatrix4fv(u.uM, false, n.m); gl.uniform4fv(u.uCor, n.cor); gl.uniform1f(u.uLuz, n.luz);
      gl.uniform1f(u.uUsaTex, n.tex ? 1 : 0);
      if (n.tex) gl.bindTexture(gl.TEXTURE_2D, n.tex);
      gl.bindVertexArray(n.malha.vao); gl.drawElements(gl.TRIANGLES, n.malha.n, gl.UNSIGNED_INT, 0);
    };
    gl.disable(gl.BLEND);
    for (const n of lista) if (n.cor[3] >= 1) um(n);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    for (const n of lista) if (n.cor[3] < 1) um(n);
    gl.depthMask(true);
  }
  // ponto do mundo -> pixel (para pôr letreiros em HTML)
  projetar(p, w, h) {
    const m = this.vp, q = [0, 1, 3].map(i => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]);
    return q[2] > 0 ? [(q[0] / q[2] * .5 + .5) * w, (.5 - q[1] / q[2] * .5) * h] : null;
  }
}

// ---------- formas básicas ----------
const Formas = {
  // chão de lado `t`, com a textura repetida `v` vezes
  chao(t, v) {
    return { p: [-t / 2, 0, -t / 2, t / 2, 0, -t / 2, t / 2, 0, t / 2, -t / 2, 0, t / 2], n: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
      u: [0, 0, v, 0, v, v, 0, v], i: [0, 2, 1, 0, 3, 2] };
  },
  esfera(raio = .5, a = 12, b = 8) {
    const g = { p: [], n: [], i: [] };
    for (let y = 0; y <= b; y++) for (let x = 0; x <= a; x++) {
      const t = x / a * Math.PI * 2, f = y / b * Math.PI, n = [Math.cos(t) * Math.sin(f), Math.cos(f), Math.sin(t) * Math.sin(f)];
      g.n.push(...n); g.p.push(n[0] * raio, n[1] * raio, n[2] * raio);
    }
    for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) {
      const i = y * (a + 1) + x; g.i.push(i, i + 1, i + a + 1, i + 1, i + a + 2, i + a + 1);
    }
    return g;
  },
  caixa() {
    const g = { p: [], n: [], i: [] };
    for (const [n, u, v] of [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]],
      [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]]) {
      const b = g.p.length / 3;
      for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.p.push(...n.map((x, k) => (x + u[k] * a + v[k] * c) / 2)); g.n.push(...n); }
      g.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    return g;
  },
  cilindro(raio = 1, a = 7) {
    const g = { p: [], n: [], i: [] };
    for (let k = 0; k <= a; k++) {
      const t = k / a * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
      g.p.push(c * raio, -.5, s * raio, c * raio, .5, s * raio); g.n.push(c, 0, s, c, 0, s);
    }
    for (let k = 0; k < a; k++) { const i = k * 2; g.i.push(i, i + 1, i + 3, i, i + 3, i + 2); }
    return g;
  },
  aro(r = 1, t = .06, a = 40) {
    const g = { p: [], n: [], i: [] };
    for (let k = 0; k <= a; k++) {
      const q = k / a * Math.PI * 2, c = Math.cos(q), s = Math.sin(q);
      g.p.push(c * (r - t), 0, s * (r - t), c * (r + t), 0, s * (r + t)); g.n.push(0, 1, 0, 0, 1, 0);
    }
    for (let k = 0; k < a; k++) { const i = k * 2; g.i.push(i, i + 2, i + 1, i + 1, i + 2, i + 3); }
    return g;
  },
  // junta várias formas coloridas numa malha só: [forma, cor, posição, escala, rotação]
  juntar(pecas) {
    const g = { p: [], n: [], c: [], i: [] };
    for (const [f, cor, p, s = [1, 1, 1], r = [0, 0, 0]] of pecas) {
      const m = M4.compor(p, r, s), base = g.p.length / 3;
      for (let v = 0; v < f.p.length; v += 3) {
        for (let e = 0; e < 3; e++) g.p.push(m[e] * f.p[v] + m[4 + e] * f.p[v + 1] + m[8 + e] * f.p[v + 2] + m[12 + e]);
        let n = [0, 1, 2].map(e => m[e] * f.n[v] / (s[0] * s[0]) + m[4 + e] * f.n[v + 1] / (s[1] * s[1]) + m[8 + e] * f.n[v + 2] / (s[2] * s[2]));
        const l = Math.hypot(...n) || 1;
        g.n.push(n[0] / l, n[1] / l, n[2] / l); g.c.push(cor[0], cor[1], cor[2]);
      }
      for (const i of f.i) g.i.push(base + i);
    }
    return g;
  },
};
