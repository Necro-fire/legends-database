# Legends Database: briefing para o Claude Code

## Objetivo
App pessoal, em português (pt-BR), sobre Asphalt Legends Unite. PWA instalado no Android. Uso de uma pessoa só.

## Regras
- Responder e escrever textos da interface em português.
- Somente leitura (pedido do dono em 11/12/2026): nada é cadastrado, editado, excluído ou importado pelo app. A única ação do dono é marcar ou desmarcar interesse em evento, carro ou notícia; os avisos saem dessas marcas.
- Não usar logos ou marca da Gameloft na identidade do app. Nome do sistema: "Legends Database". Arte do jogo só como foto de evento e de carro (ver Imagens).
- Não coletar dados de sites sem fonte permitida (só RSS/API pública escolhida pelo dono). Fontes autorizadas pelo dono em 11/12/2026: asphaltlegends.com/news (eventos, temporada, notícias; exceção por não ser RSS/API) e a API da asphalt.fandom.com (carros; mostrar sempre um aviso leve de que são dados de fãs). Em 11/12/2026 o dono pediu também, da wiki: carros principal e de suporte de cada evento e os eventos semanais (Exclusive Event, tipo `sem`, um evento por semana da temporada; dias, pista e carros exigidos vêm da wiki). Em 12/12/2026 o dono pediu, também da wiki, as recompensas de cada evento por estágio (blueprints, peças épicas, chaves, posição no ranking) e a taxa de drop de pacotes (`premiosdoevento.mjs`, lidas da mesma página do evento). A wiki NÃO publica porcentagem de sorteio por estágio das caçadas: o app mostra só o que ela traz (recompensa por condição e quantas vezes, faixas "Top N%" e a taxa de drop dos pacotes à venda, quando existe) e diz isso na ficha. Nunca estimar nem inventar porcentagens. Em 13/12/2026 o dono autorizou ler também a seção "Events" da página "<temporada> Update" da wiki para achar eventos que o site oficial não lista (Showcases, Gauntlet, reprises, hunts que faltam; `eventosdawiki.mjs`). Regra dele: o site oficial vale; a wiki só completa, e as datas que divergem ficam em `resumo.divergenciasSiteWiki`, sem mudar o evento do site. Multiplayer (World League, Season Series, Team Pursuit) fica de fora porque a wiki não traz as datas, e "TBD" também. Evento do calendário que na verdade reúne vários (ex.: "Festive Countdown TLEs", com uma linha "Dec 12 - Dec 15: carros" por parte) vira um evento por parte, com as datas do próprio site. Horários (horário de Brasília, regra em `virada.mjs`, da página Timer da wiki): eventos "Exclusive" virar às 21h (0:00 UTC); todos os outros, às 6h (9:00 UTC). A data final do calendário é o dia da troca.
- Não inventar dados: o que a fonte não traz fica em branco.
- Imagens de eventos e carros (autorizado pelo dono em 11/12/2026): o upload do dono vale primeiro; sem upload, a foto das fontes autorizadas (arte das notícias oficiais e fotos da wiki). O coletor grava só o endereço (campo `foto`); nunca baixar nem copiar essas imagens para o projeto ou a hospedagem. Sem nenhuma, e nas notícias, entram as capas de `public/imagens/`, recortadas da imagem de referência, sem logo, texto ou placas com o nome do jogo.

- Backup na nuvem (pedido do dono em 13/12/2026): banco Firebase Firestore aberto, sem login, escolhido por ele. Guarda só interesses, avisos já enviados e estado da música, num único documento `backup/dono` (`src/lib/nuvem.ts`, regras em `firestore.rules`). Nunca enviar nome, e-mail nem outros dados pessoais, nem os dados automáticos. Nunca subir lista vazia por cima de uma cópia existente nem apagar a cópia; se os dois lados mudaram, unir. A chave pública do Firebase fica em `src/lib/firebase.ts` (não é segredo); chaves privadas nunca vão para o código.

## Telas (barra inferior)
Início, Notícias, Eventos (temporada), Carros, Interesses.
- Início: banners deslizantes em proporção 16:9, eventos que terminam em breve com contagem regressiva, últimas notícias.
- Eventos: barra da temporada, calendário mensal minimizado (abre só pelo atalho "Calendário"; dias com ponto colorido por tipo; toque no primeiro e no último dia para filtrar o período, com o resultado agrupado por dia), filtro por tipo (Grand Prix, Car Hunt, Spotlight, Starway, Clube, Semanal), grupos "rolando agora / próximos 7 dias / mais adiante / encerrados".
- Notícias: lista com resumo, fonte, tempo, filtro por categoria, marcar interesse.
- Carros: busca, filtro por classe (D a S), "só os de interesse", ordenação, ficha com atributos. Botão "Comparar": toque em dois carros e abre a comparação lado a lado (classe, estrelas, rank, atributos, custos), com o maior valor destacado.
- Ficha do evento: carro principal e de suporte (quando a wiki traz) e "Recompensas" por estágio, em blocos recolhíveis, com o total de blueprints possíveis; pacotes à venda com a taxa de drop que a wiki publica.
- Interesses: o que o dono marcou (eventos, carros, notícias), categorias de notícia que geram aviso, ligar/desligar avisos.
- Avisos: evento de interesse a menos de 24 h de começar ou de terminar; carro de interesse atualizado pela fonte; notícia nova das categorias escolhidas (a primeira coleta não avisa).

## Visual
Música de fundo (pedido do dono em 11/12/2026): trilha livre de 7 faixas de Kevin MacLeod (CC BY 4.0, em `public/trilha-livre/`, crédito visível no painel; fora do cache offline), em ordem fixa e em ciclo, sempre começando pela primeira (`src/lib/musica.ts`). Volume inicial 30%, ajustável no painel (botão no topo e Menu). Só play/pausa/próxima: nunca expor barra de tempo nem avançar/voltar dentro da faixa. O app não importa música do dono (a opção foi removida a pedido dele). Nunca baixar música comercial nem pôr no projeto música sem licença livre.
Ícone do app (enviado pelo dono em 11/12/2026): logo "LD Legends" criada por ele, em `public/icones/` (192, 512 e maskable 512; a versão maskable tem margem para o recorte do Android). Não é marca da Gameloft.
Tema escuro azul-noite, roxo neon (#b026ff), ciano (#29c6ff), amarelo nos botões (#ffd21f). Fonte Exo 2 itálico forte para títulos, Saira para texto. Selos inclinados, cartões com miniatura à esquerda. Alvos de toque de pelo menos 44px.
O app é React + Vite + TypeScript + Tailwind, com o código em `src/` (veja `LEIAME.md` para rodar e instalar). `npm run build` gera `dist/`.

## Dados (plano em fases)
1. Dados automáticos (`atualizar.mjs`) no celular (IndexedDB), com marcas de interesse do dono; backup em JSON só para exportar.
2. Notícias por RSS de fontes escolhidas pelo dono.
3. Se precisar sincronizar entre aparelhos: pequeno servidor + banco.

Modelos: Evento(id, nome, tipo, inicio, fim, notas, imagem, carros?: principal e suporte, ids de carros lidos da página do evento na wiki; recompensas?: fases com linhas condição/vezes/prêmio e pacotes com taxa de drop, da mesma página), Carro(id, nome, classe, rank, estrelas, atributos, imagem), Noticia(id, titulo, resumo, fonte, url, data, categoria), Interesses(eventos, carros, noticias, categorias: ids e categorias marcadas, guardados na loja `config`), Avisos(ativo, enviados, fila). Meta, Lembrete e Nota ficaram no banco sem uso, desde o fim do Planner; carros que tinham "tenho" viraram interesse na primeira abertura.

## Estado atual
Fase 1 concluída e migrada para React/Vite (PWA offline, IndexedDB, notificações locais). Desde 11/12/2026 o app é só leitura, com marcas de interesse e calendário mensal; o cadastro manual saiu. Dados automáticos feitos por `atualizar.mjs` (testar depois de mudanças no site ou na wiki); tradução por IA opcional em `traduzir.mjs`, desligada por padrão (`TRADUZIR_IA=1`, paga, só no coletor). GitHub Actions e hospedagem em HTTPS ficam por conta do dono. Falta testar num Android. Não mudar o nome nem a versão do banco IndexedDB sem migração, nem o nome `sw.js`. Uso restrito ao dono; não divulgar.

## Imagem de referência
`imagens/referencia-visual.png`: print enviado pelo dono mostrando o estilo desejado (banner grande "Evento especial ao vivo", barra de abas, lista "Últimas notícias" com miniatura). Guia de layout e estilo, e origem das capas padrão. Não copiar a logo.
