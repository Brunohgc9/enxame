/* O cérebro da mosca em C: as mesmas equações e a mesma ordem de cada passo do Brian2
 * (estado, limiar, sinapses, reinício). Passo de 0,1 ms. Sem bibliotecas. */
#include <stdint.h>
#include <string.h>
#include <xmmintrin.h>

#ifdef _WIN32
#define EXPORTA __declspec(dllexport)
#else
#define EXPORTA
#endif

#define ATRASO 18      /* 1,8 ms */
#define REFRATARIO 22  /* 2,2 ms */
#define V0 (-52.0)

static uint64_t sorte(uint64_t *s) { /* xorshift64* */
    *s ^= *s >> 12; *s ^= *s << 25; *s ^= *s >> 27;
    return *s * 2685821657736338717ULL;
}

/* Simula os passos [s0, s0 + passos). O estado (v, g, livre, fila) fica com quem chamou.
 * forcados: se != NULL, diz (passo, entrada) quando cada entrada dispara (só para conferência).
 * Devolve quantos disparos gravou em (saida_passo, saida_neuronio), ou -1 se não coube. */
EXPORTA int64_t simular(
    int32_t n, const int64_t *ini, const int32_t *alvo, const double *peso,
    double ganho, float limiar,
    const int32_t *entradas, int32_t n_entradas, double chance, float chute,
    const uint8_t *entrada_sem_refratario,
    double *v, double *g, int32_t *livre, uint8_t *marca,
    int32_t *fila, int32_t *fila_n, uint64_t *semente,
    uint8_t *ativo, int32_t *lista, int32_t *n_ativos,
    int32_t s0, int32_t passos, const uint8_t *forcados,
    int32_t *saida_passo, int32_t *saida_neuronio, int64_t capacidade)
{
    const double am = 0.99501247919268232;  /* exp(-0,1/20) */
    const double ag = 0.98019867330675525;  /* exp(-0,1/5)  */
    const double cg = (5.0 / 15.0) * (0.99501247919268232 - 0.98019867330675525);
    int64_t total = 0;
    unsigned int antes = _mm_getcsr();
    _mm_setcsr(antes | 0x8040);  /* zera números minúsculos, que deixam a conta lenta */

    int32_t na = *n_ativos;
    for (int32_t s = s0; s < s0 + passos; s++) {
        /* 1. estado e limiar, só de quem já recebeu alguma coisa: quem nunca recebeu
         *    continua exatamente em repouso, e a conta daria o mesmo valor */
        int32_t novos = 0;
        int32_t casa = s % ATRASO;
        int32_t *chegando = fila + (int64_t)casa * n;
        int32_t quantos_chegam = fila_n[casa];
        int32_t *disparou = chegando + quantos_chegam; /* rascunho depois do que ainda vai chegar */
        if (quantos_chegam > n / 2) { _mm_setcsr(antes); return -1; }
        for (int32_t j = 0; j < na; j++) {
            int32_t i = lista[j];
            int l = livre[i] <= s;
            if (l) {
                v[i] = V0 + (v[i] - V0) * am + g[i] * cg;
                g[i] = g[i] * ag;
            }
            /* bit 0: disparou; bit 1: descansando, e por isso ignora o que chegar (como no Brian2) */
            int d = l && v[i] > limiar;
            marca[i] = (uint8_t)(d | ((!l | d) << 1));
            if (d) disparou[novos++] = i;
        }
        /* 2. estímulos (o "açúcar") */
        for (int32_t k = 0; k < n_entradas; k++) {
            int dispara = forcados ? forcados[(int64_t)(s - s0) * n_entradas + k]
                                   : (double)(sorte(semente) >> 11) * (1.0 / 9007199254740992.0) < chance;
            int32_t e = entradas[k];
            if (dispara && !(marca[e] & 2)) {
                v[e] += chute;
                if (!ativo[e]) { ativo[e] = 1; lista[na++] = e; }
            }
        }
        /* 3. o que foi disparado há 1,8 ms chega agora */
        for (int32_t c = 0; c < quantos_chegam; c++) {
            int32_t de = chegando[c];
            int64_t fim = ini[de + 1];
            for (int64_t k = ini[de]; k < fim; k++) {
                int32_t a = alvo[k];
                if (marca[a] & 2) continue;
                g[a] += peso[k] * ganho;
                if (!ativo[a]) { ativo[a] = 1; lista[na++] = a; }
            }
        }
        /* 4. reinício de quem disparou, em ordem de número, e entrada na fila */
        for (int32_t x = 1; x < novos; x++) {
            int32_t i = disparou[x], y = x - 1;
            while (y >= 0 && disparou[y] > i) { disparou[y + 1] = disparou[y]; y--; }
            disparou[y + 1] = i;
        }
        for (int32_t x = 0; x < novos; x++) {
            int32_t i = disparou[x];
            v[i] = V0;
            g[i] = 0.0;
            livre[i] = s + (entrada_sem_refratario[i] ? 0 : REFRATARIO);
            chegando[x] = i;
            if (total >= capacidade) { _mm_setcsr(antes); return -1; }
            saida_passo[total] = s;
            saida_neuronio[total] = i;
            total++;
        }
        fila_n[casa] = novos;
    }
    *n_ativos = na;
    _mm_setcsr(antes);
    return total;
}
