# Legends Database

App pessoal (PWA) para acompanhar eventos, carros, notícias e metas. O que você cadastra fica só no aparelho.

Feito com React, Vite, TypeScript e Tailwind, com service worker próprio e dados em IndexedDB.

## Rodar no computador

Precisa do Node.js 22 ou mais novo.

    npm install          (só na primeira vez)
    npm run build        (monta o app em dist/)
    npm run servidor     (abre em http://localhost:8123)

Para mexer no código com atualização automática da tela: `npm run dev`. Nesse modo não há offline nem notificações.

## Dados automáticos

    npm run atualizar

Grava `public/dados/oficial.json`; o app carrega sozinho ao abrir. O servidor local também atualiza quando os dados
têm mais de 12 horas.

| O quê | Fonte |
|---|---|
| Temporada, eventos, notícias | asphaltlegends.com/news (site oficial) |
| Carros | asphalt.fandom.com (wiki de fãs, CC BY-SA) |

- O que você alterar no app não é sobrescrito, e o que apagar não volta.
- Imagens: o coletor grava só o endereço. O celular carrega cada uma da fonte quando ela aparece na tela e guarda
  para ver sem internet (o que nunca apareceu não fica guardado). A imagem que você enviar em Editar vale mais.
- Evento sem arte própria no site usa a foto do carro do evento; sem carro identificado, a capa padrão.
  O cruzamento é feito pelo nome: se vier uma foto errada, troque em Editar.
- O site não informa o horário dos eventos: o app considera de 00:00 até 23:59.
- A wiki não tem atributos de todos os carros; os que faltam ficam em branco.
- Em carros da wiki, rank e estrelas são os **máximos** do carro. Ajuste os seus pelo botão Editar.
- Na ficha do carro, estrelas, blueprints e custos em créditos vêm da lista de veículos da wiki. A quantidade e o
  preço das peças épicas seguem a regra geral por classe publicada lá. A wiki não informa, para todos os carros,
  quantas peças incomuns e raras são necessárias, por isso o app mostra só o custo delas.
- Se o site ou a wiki mudarem de formato, o comando avisa o erro e mantém os dados anteriores.

## Tradução das notícias (opcional, paga)

Os textos em português ficam em `traducoes.json`. Sem a tradução ligada, o que for novo aparece em inglês.
Com ela, o coletor pede à API da Claude a tradução dos eventos e o resumo das notícias, e guarda o resultado
no mesmo arquivo, para não pagar duas vezes pelo mesmo texto.

    ant auth login                          (conta do Claude Console; ou defina ANTHROPIC_API_KEY)
    TRADUZIR_IA=1 npm run atualizar         (Git Bash)
    $env:TRADUZIR_IA=1; npm run atualizar   (PowerShell)

Se o Claude Code avisar que o `/login` dele está para vencer, rode `/login` antes de continuar,
para ele não passar a usar essa outra conta sem perguntar.

A chave fica só no computador (ou no GitHub) que roda o coletor; o app no celular não a recebe.
Se a API falhar, a atualização continua, com aviso, e o que faltou fica em inglês.

## Notificações

No app: menu → **Ativar notificações**. Avisa lembretes vencidos e eventos que acabam em menos de 24 h.

- Com o app aberto, o aviso sai em até 1 minuto.
- Com o app fechado, depende de o Android acordá-lo. Só funciona com o app instalado, e o intervalo é decidido
  pelo sistema (podem passar muitas horas). **Não use como despertador.**
- Aviso na hora exata, com o app fechado, exigiria um servidor de push.

## Instalar no Android

O Android só instala o app se ele for servido por **HTTPS**. Rode `npm run build` e publique o conteúdo da pasta
`dist/` em uma hospedagem de arquivos estáticos (GitHub Pages, Netlify, Cloudflare Pages etc.). Depois abra o
endereço no Chrome do celular e escolha **Menu ⋮ → Instalar app** (ou **Adicionar à tela inicial**).

A hospedagem recebe só o código e os dados coletados. O que você cadastra não sai do celular.

## Quando colocar no GitHub

Para o GitHub Actions rodar o coletor sozinho, cada execução precisa de, nesta ordem:

1. `npm ci`
2. `npm run atualizar`
3. gravar no repositório `public/dados/oficial.json` e `traducoes.json` (sem o segundo, a tradução é paga de novo a cada vez)
4. `npm run build`
5. publicar `dist/`

Com tradução, guarde a chave em um *secret* `ANTHROPIC_API_KEY` e defina `TRADUZIR_IA=1`. Nunca grave a chave em arquivo.

## Backup

No app, toque no menu (canto superior esquerdo) → **Exportar backup**. Para restaurar, **Importar backup**
(substitui tudo o que estiver no aparelho).

Os dados pertencem ao endereço onde o app está instalado: se mudar de hospedagem, exporte antes.

## Pastas

| Pasta ou arquivo | O que é |
|---|---|
| `src/` | código do app: `telas/`, `componentes/`, `lib/` (dados e regras), `sw.ts` (offline e notificações) |
| `public/` | fontes, ícones, imagens, manifest e `dados/oficial.json` |
| `atualizar.mjs`, `traduzir.mjs` | coletor |
| `servidor.mjs` | servidor local |
| `dist/` | app montado, o que vai para a hospedagem (gerado, não edite) |
| `imagens/` | referência visual |

A versão do cache offline é calculada no build: depois de mudar o código, basta montar e publicar de novo.
O app instalado troca de versão na segunda vez que for aberto.

As capas em `public/imagens/` foram recortadas da referência. Se essa arte for de terceiros, não deixe o app num endereço divulgado.

Fontes Exo 2 e Saira: SIL Open Font License 1.1.
