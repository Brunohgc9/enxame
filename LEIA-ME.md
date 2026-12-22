# Enxame: o war das moscas

Abrir: `iniciar.bat` e depois http://localhost:8765

## O cérebro

- `motor_c.py` + `nucleo.c`: o modelo de Shiu et al. (FlyWire 783, 138.639 neurônios) em C.
  Compila sozinho na primeira vez (Visual Studio no Windows, gcc no Linux).
- `conferir.py PASTA_DOS_DADOS`: dá os mesmos estímulos ao Brian2 e ao C e compara disparo por disparo.
  Em 22/12/2026: 1.627 de 1.627 (90 Hz) e 2.446 de 2.446 (150 Hz) idênticos.
- `motor.py`: a versão em Brian2, usada se o C não compilar (`ENXAME_MOTOR=brian` força).
- `motor_gpu.py`: placa de vídeo (Kaggle). Recebeu a mesma correção do descanso após o disparo,
  mas não foi rodado depois dela.

## O que o cérebro decide e o que é regra

Decide: batalhas, votações da Assembleia, o Conselho de cada turno, o Oráculo e o Laboratório.
Regra do jogo: a dose de açúcar de cada lado, acontecimentos, preço do néctar, genes, guerra fria.
A mosca não entende a pergunta: ela só prova o açúcar de cada opção.

## Telas

- `web/tv.js` + `tv.css`: a cara atual (planeta em 3D, estilo telejornal). O mapa plano continua no botão.
- `web/index.html`: o jogo. `novo.js` (cidade 3D, jornal, guerra fria), `conselho.js`, `vivo.js`
  (acontecimentos, preço), `jornal.js` (jornal, almanaque, segundo plano).
- `web/aprender.html`: lições. `web/laboratorio.html`: calar neurônios e medir.

## Próximos passos possíveis

- Levar as novidades para o Kaggle.
- Jogar com amigos: hoje o estado fica no navegador; precisa passar para o servidor.
- App de celular acessível de fora de casa (túnel ou hospedagem).

## Kaggle

`kaggle/enxame_tudo.zip` (enviar como Dataset) e `kaggle/ligar_tudo.py` (colar numa célula). Montado em 22/12/2026, ainda não rodado lá.
