# Como o Enxame funciona

## 1. A ideia

O navegador guarda a guerra e desenha o planeta. Um servidor em Python guarda os cérebros. Quando há
uma decisão, a página descreve a situação como **doses de açúcar**, o servidor simula o cérebro, conta
quantas vezes o neurônio motor **MN9** (o que estica a tromba) disparou, e a página aplica o resultado.

```
navegador (web/)  --POST /batalha-->  servidor.py --> piscina.py --> motor_c.py + nucleo.c
     ^                                                                    |
     +-------------------- disparos do MN9 -------------------------------+
```

## 2. Uma partida

- Três enxames e os Rebeldes disputam territórios. Cada turno tem três passos: pôr moscas, atacar e mover.
- Cada um tem um objetivo (continentes ou número de territórios). Vence quem cumprir ou restar.
- **Mundo das moscas** (padrão): ninguém comanda, as moscas jogam sozinhas.
- **Sandbox** (menu, botão Modos): você monta um país e joga; amigos entram pelo link da sala.
- Cada modo tem a sua guerra salva no navegador.

## 3. Uma batalha

1. Até 3 atacantes e 2 defensoras; humor, clima, unidades e manobras somam ou tiram alguns Hz do estímulo.
2. O estímulo vai para os **21 neurônios do açúcar**.
3. São simulados até 200 ms. Ganha o lado cuja tromba disparou mais; a defesa leva o empate.
4. O resultado varia porque os disparos de entrada chegam em momentos sorteados.

## 4. O modelo do cérebro

Integra e dispara com vazamento (LIF), como em Shiu et al. (2024): repouso −52 mV, limiar −45 mV,
membrana 20 ms, sinapse 5 ms, refratário 2,2 ms, atraso 1,8 ms, 0,275 mV por sinapse. Acetilcolina
excita; GABA e glutamato inibem. `nucleo.c` é a versão rápida em C; `conferir.py` compara disparo por
disparo com o Brian2 (idênticos em 22/12/2026). `motor_gpu.py` usa placa de vídeo.

### O cérebro no navegador

No site não existe servidor. `site.js` responde aos pedidos do jogo no mesmo formato e reparte as moscas
entre até 3 Web Workers, cada um com uma cópia do cérebro (`cerebro-worker.js`, porte do `nucleo.c`).
O conectoma vai compactado em `web/cerebro/` e fica guardado no navegador depois da primeira visita.

## 5. Aprendizado

Depois de uma vitória ou de um treino, as conexões excitatórias em que o neurônio de antes disparou
antes do de depois crescem 5% do peso original, até 1,5 vez (`motor.py`, `APRENDE` e `TETO`). Cada país
guarda as suas; um jogo novo apaga. É inspirado na regra de Hebb com recompensa. A mosca real aprende
no corpo cogumelo, com dopamina, e em geral **enfraquece** sinapses: o jogo simplifica.

## 6. O que o cérebro decide e o que é regra

**Cérebro:** força de cada lado nas batalhas, votações, conselho de cada turno, oráculo e laboratório.
**Regra do jogo:** economia, clima, doenças, o tamanho das doses e as consequências. A mosca não entende
a pergunta: ela só prova o açúcar de cada opção.

## 7. Mapa dos arquivos

| Arquivo | Faz |
|---|---|
| `servidor.py` | páginas, rotas do cérebro e das salas |
| `piscina.py` | divide as moscas entre os cérebros, guarda a memória |
| `motor_c.py`, `nucleo.c`, `motor.py`, `motor_gpu.py` | simulação |
| `web/jogo.js` | territórios, turnos, batalhas, vitória |
| `web/guerra.js`, `arsenal.js`, `crimes.js`, `vida.js`, `aliancas.js`, `carreira.js` | armas, tropas, prisioneiras, pactos, generais |
| `web/mundo2.js`, `sociedade.js`, `novo.js`, `odisseia.js` | país, líderes, guerra fria, Cavalo de Troia |
| `web/sala.js`, `comandos.js`, `mesa.js` | amigos, comandos do convidado, barra de jogo |
| `web/tv.js`, `tresd/` | planeta em 3D |
| `web/aprender.html`, `laboratorio.html` | lições e experimentos |
| `web/site.js`, `cerebro-worker.js`, `cerebro/` | o site publicado: cérebro no navegador |
| `exportar_cerebro.py` | gera `web/cerebro/` a partir dos dados |
| `iniciar.py` | liga o jogo no que o computador aguentar |
| `testar.py`, `web/autoteste.js` | testes do servidor e das guerras |
| `kaggle/` | rodar no Kaggle com GPU |

## 8. Rotas do servidor

`/batalha`, `/moscas` (uma simulação por mosca), `/vivo/moscas` (transmite os disparos), `/treinar`,
`/esquecer`, `/prova` (cérebro normal contra adulterado), `/laboratorio`, `/status`.
O cérebro só atende o próprio computador. Convidados usam apenas `/sala/entrar`, `ver` e `agir`,
com o código da sala; o anfitrião confere cada ação.

## 9. Configuração

`ENXAME_REDE=1` aceita amigos da rede · `ENXAME_PORTA` muda a porta · `ENXAME_TRABALHADORES` número de
cérebros · `ENXAME_FALSO=1` cérebro de mentira para testes · `ENXAME_REMOTO=1` exige chave (túnel).

## 10. Limites conhecidos

- O convidado não tem o quadro "Perguntar às moscas"; a jogada dele expira em 2 minutos.
- No site publicado não há sala nem aprendizado. Enquanto o cérebro baixa, ou em aparelho com pouca
  memória, as batalhas são sorteadas de medições gravadas.
- O motor do navegador foi conferido só pelas médias do MN9, não disparo por disparo.
- A versão de placa de vídeo não foi conferida contra o Brian2 depois da última correção.
