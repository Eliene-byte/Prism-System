# Prisma Online · Caderno de imagem 01

**O que cabe em um pixel?** é uma aula aberta de Ciências e Tecnologia para os anos finais do Fundamental. Abra **Prisma Online** no menu, no mural do estudante ou diretamente em `#/prisma-online`. Não exige conta, IA, chave ou consulta externa. O pacote de estudo offline inclui a aula e as duas fotografias; os exercícios não alteram o plano nem a nota de ninguém.

![Lupa do Prisma sobre a íris de Chelsea. A coordenada (145, 113) tem RGB (159, 127, 68). Fotografia de Stefan van der Walt, CC0.](prisma-online/lupa.webp)

## Roteiro de cerca de dez minutos

1. Na xícara, selecione **Pires**: o ponto (453, 210) tem RGB (186, 48, 18). Compare-o com **Borda clara**: (247, 235, 223). Descreva a diferença usando números, não apenas o nome de uma cor.
2. Isole **G** na lupa: os outros dois canais passam a zero **só na visualização**. A foto e o quadro “Pixel original” não mudam. Na gata, tente comparar a pupila com a íris. Para escolher outro ponto, clique na foto ou use as setas nos controles de posição. Uma margem de quatro pixels mantém toda a janela de 9 × 9 dentro da imagem.
3. Faça as duas questões, releia a pista se errar e conclua a prática. A experiência é temporária; não mede visão de cores nem certifica domínio. Ela diferencia composição aditiva de luz, intensidade dos canais e cor aparente de um objeto.

## Origem e direitos das imagens

As fotos **não são imagens geradas por IA** nem foram obtidas de agregadores sem licença. São as imagens de referência distribuídas pelo projeto científico **scikit-image**, versão 0.25.2, revisão `e8a42ba85aaf5fd9322ef9ca51bc21063b22fcae`. A dedicação [CC0](https://creativecommons.org/publicdomain/zero/1.0/deed.pt-br) de **cada fotógrafo** é declarada na documentação do próprio arquivo, não inferida da licença do software. Os créditos, o original e a comprovação de licença estão também no final da aula, com um botão **Baixar foto (WebP)** em cada ficha.

| Fotografia e autoria                                                         | Original e confirmação de CC0                                                                                                                                                                                                                                                                 | SHA-256 do PNG original                                            |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Xícara de café, Rachel Michetti; cortesia do Pikolo Espresso Bar (600 × 400) | [PNG original](https://github.com/scikit-image/scikit-image/blob/e8a42ba85aaf5fd9322ef9ca51bc21063b22fcae/skimage/data/coffee.png) · [declaração individual](https://github.com/scikit-image/scikit-image/blob/e8a42ba85aaf5fd9322ef9ca51bc21063b22fcae/skimage/data/_fetchers.py#L912-L928)  | `cc02f8ca188b167c775a7101b5d767d1e71792cf762c33d6fa15a4599b5a8de7` |
| Chelsea, Stefan van der Walt (451 × 300)                                     | [PNG original](https://github.com/scikit-image/scikit-image/blob/e8a42ba85aaf5fd9322ef9ca51bc21063b22fcae/skimage/data/chelsea.png) · [declaração individual](https://github.com/scikit-image/scikit-image/blob/e8a42ba85aaf5fd9322ef9ca51bc21063b22fcae/skimage/data/_fetchers.py#L890-L905) | `596aa1e7cb875eb79f437e310381d26b338a81c2da23439704a73c4651e8c4bb` |

Conversão sem redimensionamento nem perda (ImageMagick): `convert original.png -strip -define webp:lossless=true -quality 85 foto.webp`. As cópias em `public/images/prisma-foto-{coffee,chelsea}.webp` são servidas pelo próprio Prisma. A lupa lê os pixels decodificados **nas dimensões originais**, não uma miniatura nem uma tabela de valores inventados. Links para os créditos só abrem o site de origem quando o leitor os aciona.
