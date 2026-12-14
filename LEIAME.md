# Legends Database

App pessoal (PWA) para acompanhar eventos, carros e notícias. É só para leitura: os dados vêm do coletor, e o que você
faz no app é marcar interesse. As marcas ficam só no aparelho.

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

- Imagens: o coletor grava só o endereço. O celular carrega cada uma da fonte quando ela aparece na tela e guarda
  para ver sem internet (o que nunca apareceu não fica guardado).
- Evento sem arte própria no site usa a foto do carro do evento; sem carro identificado, a capa padrão.
  O cruzamento é feito pelo nome.
- O site não informa o horário dos eventos: o app considera de 00:00 até 23:59.
- A wiki não tem atributos de todos os carros; os que faltam ficam em branco.
- Em carros da wiki, rank e estrelas são os **máximos** do carro.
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

## Música de fundo

O app toca 7 faixas de Kevin MacLeod (incompetech.com) em ciclo, sempre na mesma ordem, e sempre abre na primeira:
Volatile Reaction, Aggressor, Metalmania, Rocket Power, Hyperfun, Dance Monster e Danger Storm.

- Os arquivos ficam em `public/trilha-livre/`. A licença é Creative Commons Atribuição 4.0: permite usar e redistribuir,
  desde que o autor seja creditado. O crédito aparece no painel de música.
- Volume inicial de 30%; o controle fica no painel (nota musical do topo ou Menu) e o valor fica guardado.
- Dá para pausar e pular para a próxima faixa. Não há barra de tempo: não dá para avançar nem voltar dentro da música
  (também não na tela de bloqueio do Android).
- O navegador só deixa o som começar depois do primeiro toque na tela; a música começa nesse toque.
- Não entram no modo offline (são 43 MB): precisam de conexão.

## Notificações

Na aba **Interesses**: toque em **Ligar avisos**. Os avisos são só do que você marcou (botão **Marcar interesse** na
ficha de evento, carro ou notícia) e das categorias de notícia escolhidas na mesma aba:

- evento marcado a menos de 24 h de começar ou de terminar;
- carro marcado que a fonte atualizou;
- notícia nova das categorias escolhidas (a primeira coleta não avisa).

- Com o app aberto, o aviso sai em até 1 minuto.
- Com o app fechado, depende de o Android acordá-lo. Só funciona com o app instalado, e o intervalo é decidido
  pelo sistema (podem passar muitas horas). **Não use como despertador.**
- Aviso na hora exata, com o app fechado, exigiria um servidor de push.

## Instalar no Android

O Android só instala o app se ele for servido por **HTTPS**. Rode `npm run build` e publique o conteúdo da pasta
`dist/` em uma hospedagem de arquivos estáticos (GitHub Pages, Netlify, Cloudflare Pages etc.). Depois abra o
endereço no Chrome do celular e escolha **Menu ⋮ → Instalar app** (ou **Adicionar à tela inicial**).

A hospedagem recebe só o código e os dados coletados. Suas marcas de interesse não saem do celular.

## Quando colocar no GitHub

Para o GitHub Actions rodar o coletor sozinho, cada execução precisa de, nesta ordem:

1. `npm ci`
2. `npm run atualizar`
3. gravar no repositório `public/dados/oficial.json` e `traducoes.json` (sem o segundo, a tradução é paga de novo a cada vez)
4. `npm run build`
5. publicar `dist/`

Com tradução, guarde a chave em um *secret* `ANTHROPIC_API_KEY` e defina `TRADUZIR_IA=1`. Nunca grave a chave em arquivo.

## Backup

No app, toque no menu (canto superior esquerdo) → **Cópia das suas marcas**.

- **Guardar cópia (backup):** abre a folha de compartilhar do Android (Drive, WhatsApp, e-mail…) com um arquivo pequeno
  (alguns KB) com seus interesses, carros que você tem, avisos já enviados, volume da música e o histórico de temporadas passadas.
- **Restaurar cópia:** escolha o arquivo (num app recém-instalado, por exemplo). O app **junta** o arquivo com o que já
  tem; nada é trocado nem apagado. Backups antigos (versão 1) também funcionam.

Apagar o app apaga as marcas do aparelho, então guarde uma cópia antes. O menu mostra a data da última cópia.

Os dados pertencem ao endereço onde o app está instalado: se mudar de hospedagem, exporte antes.

### Backup automático no GitHub (recomendado, grátis)

As marcas são salvas num arquivo público (`marcas.json`) no ramo `dados-marcas` deste mesmo repositório, longe do `main`
(não mexe no app nem na publicação). Cada mudança vira um commit nesse ramo, então o histórico fica visível no GitHub. Se você apagar o app e instalar de novo, as marcas voltam sozinhas (ler não precisa de senha).

1. O ramo `dados-marcas` já existe (com um `marcas.json` vazio). Se usar outro repositório ou nome, ajuste `src/lib/github.ts`.
2. GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token.
   Em *Repository access* escolha **Only select repositories** → `legends-database`; em *Permissions → Repository permissions*, **Contents: Read and write**.
3. No app: menu → **Nuvem** → cole o token → **Guardar token e sincronizar**. O token fica só neste aparelho (nunca no código).
4. Guarde o token no gerenciador de senhas: num app novo, restaurar não precisa dele, mas para salvar de novo sim.

Nunca coloque o token no código nem no repositório: ele é público e o GitHub revoga tokens expostos. O token vale para o
repositório todo (o GitHub não limita por ramo), então ele só pode ficar no celular. Se preferir isolar de vez, crie um
repositório separado só para os dados e ajuste `src/lib/github.ts`.

### Backup automático na nuvem (Firebase, alternativa)

Só vale se `GITHUB.dono` em `src/lib/github.ts` estiver vazio.

Guarda só as suas marcas (interesses, categorias de aviso, avisos já enviados, volume da música). Se você apagar o app e
instalar de novo, elas voltam sozinhas. O banco é aberto (sem login), a pedido do dono: as regras em `firestore.rules`
só deixam ler e gravar o documento `backup/dono`, sem apagar e sem listar.

1. Em <https://console.firebase.google.com> crie um projeto (pode desligar o Google Analytics).
2. **Build → Firestore Database → Criar banco de dados** (modo produção, qualquer região).
3. Aba **Regras**: cole o conteúdo de `firestore.rules` e toque em **Publicar**.
4. **Configurações do projeto (engrenagem) → Seus apps → Web `</>`**: registre um app e copie `projectId` e `apiKey`.
5. Cole os dois em `src/lib/firebase.ts`, rode `npm run build` e publique. No app, menu → **Nuvem** mostra a última cópia.

Quem tiver o `projectId` e a `apiKey` (que ficam no código do app) pode sobrescrever o documento. Por isso o app nunca
envia uma lista vazia por cima de uma cópia que existe, e se os dois lados mudaram junta as marcas em vez de escolher um.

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
O app instalado procura versão nova ao abrir, ao voltar para ele e a cada 30 minutos. Quando acha, mostra no topo
um aviso com o botão **Atualizar** (ou use menu → **Procurar atualização do app**). Não precisa apagar e instalar de novo.
A primeira vez depois desta mudança ainda exige a atualização antiga (abrir o app duas vezes), porque a versão instalada
no celular ainda não tem esse aviso.

As capas em `public/imagens/` foram recortadas da referência. Se essa arte for de terceiros, não deixe o app num endereço divulgado.

Fontes Exo 2 e Saira: SIL Open Font License 1.1.

## Vídeo de abertura
- O vídeo fica em `public/abertura/abertura.mp4` (5 s, vertical). Toca uma vez ao abrir o app, com botão "Pular"; a música de fundo começa quando ele acaba.
- O vídeo sempre toca com som: se o Android bloquear o som automático, aparece "Toque para começar" e o vídeo só roda depois do toque. Fica fora do cache offline, como a trilha: sem internet, o app pula a abertura.
- Para trocar o vídeo, substitua o arquivo mantendo o nome e rode `npm run build`.
