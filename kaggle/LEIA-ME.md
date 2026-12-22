# Enxame no Kaggle

**Status: revisado e conferido no seu PC; ainda NÃO rodou dentro do Kaggle nesta versão.**
O motor em C deu 100% dos disparos iguais ao Brian2 aqui (Windows). O motor da placa de vídeo não pôde
ser executado aqui (sem PyTorch): só foi revisado.

## Passo a passo
1. Entre em kaggle.com com a sua conta.
2. **Datasets → New Dataset** e envie `enxame_tudo.zip` (desta pasta). Se já tiver um Dataset antigo do
   jogo, use **New Version** nele, ou remova o antigo do notebook.
3. **Create → New Notebook** e, em **Add Input**, escolha esse Dataset.
4. Em **Settings**: **Internet → On**. Opcional: **Accelerator → GPU T4 x2** (gasta a cota de GPU).
5. Cole **todo o conteúdo de `ligar_tudo.py`** numa célula e rode. Leva alguns minutos.
6. No fim aparece `ABRA: https://....trycloudflare.com/?chave=...`. Abra esse endereço no navegador.
7. Deixe a célula rodando enquanto joga. Ao fechar a sessão, o endereço some.
8. Para atualizar ou religar, rode a mesma célula de novo (ela desliga o servidor anterior). A chave e o
   endereço mudam.

## Se der errado
- "não achei o jogo": o Dataset não foi adicionado em **Add Input**.
- "o connectoma não veio": a Internet está desligada.
- "ATENÇÃO: algo não subiu": copie o registro que aparece logo abaixo. O registro inteiro fica em
  `/kaggle/working/servidor.log` (o do túnel em `/kaggle/working/tunel.log`).

## Cuidados
- **Não compartilhe o endereço com `?chave=`**: quem tem a chave usa a sua cota. Para amigos, use o
  convite da sala (`#sala=...`), que não leva a chave.
- **Túnel:** a célula baixa o `cloudflared` e abre um endereço público temporário. Não confirmei se os
  termos do Kaggle permitem isso; leia antes (kaggle.com/terms).
- Cota gratuita e limite de sessão variam; o Kaggle encerra sessões ociosas.

Os outros arquivos desta pasta (`ligar.py`, `ligar_gpu.py`, `.ipynb`, zips antigos) são de versões
anteriores: use só `enxame_tudo.zip` + `ligar_tudo.py`.
