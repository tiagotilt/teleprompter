# Tiago Tilt Teleprompter

[Abrir o teleprompter](https://tiagotilt.github.io/teleprompter/)

## Preparar o iPad

1. Abra o link no Safari, com internet, fora da navegação privada.
2. Toque em Compartilhar → Adicionar à Tela de Início. Abra o aplicativo pelo novo ícone e aguarde “Disponível offline”.
3. Faça um roteiro de teste, ative o modo avião, feche e reabra pelo mesmo ícone. Confira a leitura antes de sair para gravar.
4. Se necessário, ajuste o bloqueio automático durante a gravação. Ao terminar, restaure o tempo anterior.

A biblioteca usa o armazenamento local do navegador. O Safari e o ícone da Tela de Início podem usar bibliotecas separadas. Mantenha os originais no Notas ou exporte uma cópia. Limpar os dados do site ou perder o cache pode apagar textos ou exigir outro acesso online.

## Gravar

Toque em Novo e cole um texto ou importe um TXT em UTF-8. Selecione uma expressão e toque em Destaque para marcá-la com **dois asteriscos** de cada lado. Use `[pausa]` para segurar o texto por dois segundos. A duração é estimada pela quantidade de palavras e pausas.

Use Espelhar texto para um vidro refletor. Toque para pausar e continuar. Arraste para procurar uma frase. Com teclado, use espaço para reproduzir, setas laterais para saltar, setas verticais para regular a velocidade e Esc para voltar ao editor.

## Controle opcional

Com internet nos dois dispositivos, toque em Controle → Gerar QR de controle. Use a câmera do celular e abra o link. Aguarde a conexão. Mantenha ambas as telas ativas. Use Encerrar controle para desfazer o pareamento.

O QR contém uma chave aleatória de sessão. Não compartilhe o link ou uma captura do QR. A chave fica no fragmento da URL. Os comandos e o estado da leitura usam AES-GCM e passam pelo [serviço MQTT público da EMQX](https://www.emqx.com/en/mqtt/public-mqtt5-broker). O serviço vê metadados da conexão e pode ficar indisponível. Os textos e títulos não são enviados. A leitura local funciona sem o controle.

## Implementação

Aplicação estática sem etapa de compilação. Para testar no computador, sirva a pasta com um servidor HTTP em localhost. Para uso offline em outro aparelho, publique com HTTPS. Ao alterar os recursos instaláveis, atualize a versão do cache em `sw.js`.

O gerador de QR em `qr.js` usa QRCode for JavaScript de Kazuhiko Arase, distribuído em qrcode-terminal. Os avisos estão no arquivo e em LICENCA-QR.txt.
