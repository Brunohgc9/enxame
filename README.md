# Enxame: a guerra das moscas

Um War num planeta 3D em que os exércitos são moscas-das-frutas e cada batalha é decidida por uma
simulação do cérebro inteiro de *Drosophila melanogaster* (138.639 neurônios, conectoma FlyWire v783).

- **Jogar no navegador (demonstração):** https://brunohgc9.github.io/enxame-site/
- **Aprender a neurociência:** https://brunohgc9.github.io/enxame-site/aprender.html
- **Como tudo funciona:** [COMO-FUNCIONA.md](COMO-FUNCIONA.md)

## Demonstração e jogo completo

| | Site publicado | No seu computador |
|---|---|---|
| Moscas jogando sozinhas, planeta, armas, alianças | sim | sim |
| Cérebro ao vivo e laboratório | sim, no seu navegador (baixa 39 MB) | sim, no servidor |
| Aprendizado das moscas | não | sim |
| Jogar com amigos | não | sim, na mesma rede |

## Jogar sem instalar nada

Abra https://brunohgc9.github.io/enxame-site/

## Clonar e rodar

Precisa de [Python 3.10 ou mais novo](https://www.python.org/downloads/) e do git.

```powershell
git clone https://github.com/Brunohgc9/enxame.git
```

```powershell
cd enxame
```

```powershell
pip install -r requirements.txt
```

```powershell
python iniciar.py
```

No Linux e no Mac use `python3`, ou `./iniciar.sh`. O navegador abre sozinho.

O iniciador escolhe o melhor que o seu computador aguenta:

| Você tem | O que acontece |
|---|---|
| Compilador C (Visual Studio no Windows, gcc no Linux x86) | servidor completo: cérebro em C, aprendizado e sala com amigos. Baixa os dados na primeira vez e usa uns 3 GB de RAM |
| Só o Python | o cérebro roda dentro do navegador, sem aprendizado nem sala |

`python iniciar.py --amigos` aceita amigos da mesma rede Wi-Fi.

## Conferir se está tudo funcionando

```powershell
python testar.py
```

Testa o servidor com o cérebro de verdade: batalhas, transmissão ao vivo, treino, laboratório e sala
(`--rapido` testa só as rotas, sem baixar os dados). Para testar as guerras, abra o jogo com
`?autoteste` no fim do endereço e clique em **Testar todas as guerras**.

## Créditos e licenças dos dados

- Modelo de disparos: Shiu et al., *Nature*, 2024, [código](https://github.com/philshiu/Drosophila_brain_model).
- Conectoma e anotações: FlyWire (Dorkenwald et al. e Schlegel et al., *Nature*, 2024). Os dados do FlyWire
  têm termos próprios, de uso não comercial com citação. `web/neuronios.bin` e `meta.json` derivam deles.
- Mapa: Natural Earth (domínio público).
- Texturas e céus: Poly Haven (CC0). Modelos de cidade: Kenney (CC0).

As bombas, os crimes de guerra, os líderes e os países são ficção de jogo.

## Rodar no Kaggle

Gere o pacote com `python kaggle/empacotar.py`, envie o zip como Dataset e siga `kaggle/LEIA-ME.md`.
