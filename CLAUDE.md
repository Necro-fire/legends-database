# Legends Database: briefing para o Claude Code

## Objetivo
App pessoal, em português (pt-BR), sobre Asphalt Legends Unite. PWA instalado no Android. Uso de uma pessoa só.

## Regras
- Responder e escrever textos da interface em português.
- Não usar logos ou marca da Gameloft na identidade do app. Nome do sistema: "Legends Database". Arte do jogo só como foto de evento e de carro (ver Imagens).
- Não coletar dados de sites sem fonte permitida (só RSS/API pública escolhida pelo dono). Fontes autorizadas pelo dono em 11/12/2026: asphaltlegends.com/news (eventos, temporada, notícias; exceção por não ser RSS/API) e a API da asphalt.fandom.com (carros; mostrar sempre um aviso leve de que são dados de fãs).
- Não inventar dados: o que a fonte não traz fica em branco.
- Imagens de eventos e carros (autorizado pelo dono em 11/12/2026): o upload do dono vale primeiro; sem upload, a foto das fontes autorizadas (arte das notícias oficiais e fotos da wiki). O coletor grava só o endereço (campo `foto`); nunca baixar nem copiar essas imagens para o projeto ou a hospedagem. Sem nenhuma, e nas notícias, entram as capas de `public/imagens/`, recortadas da imagem de referência, sem logo, texto ou placas com o nome do jogo.

## Telas (barra inferior)
Início, Notícias, Eventos (temporada), Carros, Planner.
- Início: banners deslizantes, eventos que terminam em breve com contagem regressiva, últimas notícias.
- Eventos: barra da temporada, filtro por tipo (Grand Prix, Car Hunt, Spotlight, Starway, Clube), grupos "rolando agora / próximos 7 dias / mais adiante / encerrados".
- Notícias: lista com resumo, fonte, tempo, filtro por categoria, salvar.
- Carros: busca, filtro por classe (D a S), "só os que tenho", ordenação, ficha com atributos.
- Planner: metas com progresso, lembretes marcáveis, notas.

## Visual
Tema escuro azul-noite, roxo neon (#b026ff), ciano (#29c6ff), amarelo nos botões (#ffd21f). Fonte Exo 2 itálico forte para títulos, Saira para texto. Selos inclinados, cartões com miniatura à esquerda. Alvos de toque de pelo menos 44px.
O app é React + Vite + TypeScript + Tailwind, com o código em `src/` (veja `LEIAME.md` para rodar e instalar). `npm run build` gera `dist/`.

## Dados (plano em fases)
1. Cadastro manual no app (formulário), dados no celular (IndexedDB), exportar/importar backup em JSON.
2. Notícias por RSS de fontes escolhidas pelo dono.
3. Se precisar sincronizar entre aparelhos: pequeno servidor + banco.

Modelos: Evento(id, nome, tipo, inicio, fim, notas, imagem), Carro(id, nome, classe, rank, estrelas, atributos, tenho, pecas, imagem), Noticia(id, titulo, resumo, fonte, url, data, categoria, salva), Meta(id, titulo, atual, total, tipo), Lembrete(id, texto, quando, feito), Nota(texto).

## Estado atual
Fase 1 concluída e migrada para React/Vite (PWA offline, cadastro, IndexedDB, backup, notificações locais). Dados automáticos feitos por `atualizar.mjs` (testar depois de mudanças no site ou na wiki); tradução por IA opcional em `traduzir.mjs`, desligada por padrão (`TRADUZIR_IA=1`, paga, só no coletor). GitHub Actions e hospedagem em HTTPS ficam por conta do dono. Falta testar num Android. Não mudar o nome nem a versão do banco IndexedDB sem migração, nem o nome `sw.js`. Uso restrito ao dono; não divulgar.

## Imagem de referência
`imagens/referencia-visual.png`: print enviado pelo dono mostrando o estilo desejado (banner grande "Evento especial ao vivo", barra de abas, lista "Últimas notícias" com miniatura). Guia de layout e estilo, e origem das capas padrão. Não copiar a logo.
