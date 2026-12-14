export type TipoEvento = 'gp' | 'hunt' | 'spot' | 'star' | 'club' | 'esp' | 'tle' | 'sem';
export type TipoMeta = TipoEvento | 'outro';
export type Categoria = 'Atualizações' | 'Eventos' | 'Carros' | 'Comunidade' | 'Guias';
export type Classe = 'D' | 'C' | 'B' | 'A' | 'S' | '?';

/* Carros do evento segundo a wiki, como ids da lista de carros; principal vazio = a wiki não diz qual é */
export interface CarrosDoEvento { principal: string; suporte: string[] }
/* Recompensas por estágio, como a wiki publica. A wiki não traz porcentagem de sorteio por estágio:
   traz o que cada condição dá (e quantas vezes), faixas de posição (Top 1%…) e, em alguns eventos, a taxa de drop de pacotes à venda.
   `vezes` 0 = a wiki não informa; `bp` e `epicas` são os blueprints e peças épicas da linha, já multiplicados pelas vezes. */
export interface LinhaRecompensa { quando: string; vezes: number; premio: string; nota: string; bp: number; epicas: number }
export interface FaseRecompensa { nome: string; detalhe: string; somar: boolean; linhas: LinhaRecompensa[] }
export interface PacoteDoEvento { nome: string; carros: string; custo: string[]; blueprints: string[]; taxa: number }
export interface Recompensas { fases: FaseRecompensa[]; pacotes: PacoteDoEvento[] }
export interface Evento { id: string; nome: string; tipo: TipoEvento; inicio: string; fim: string; notas: string; imagem: string; foto: string; carros?: CarrosDoEvento; recompensas?: Recompensas; temporada?: string }
export interface Atributos { velocidade: number; aceleracao: number; controle: number; nitro: number }
export interface Estrela extends Atributos { rank: number; cartas: number; chave: boolean }
/* Valores de estrelas e peças, como a wiki publica; 0 ou '' = a fonte não traz */
export interface Evolucao {
  porEstrela: Estrela[]; raridade: string; rankOverclock: number; tanque: number; recarga: string;
  custos: { melhorias: number; incomuns: number; raras: number; epicas: number; total: number };
  epicas: { quantidade: number; preco: number };
  troca: { carta: number; incomum: number; rara: number; epica: number; chave: number };
}
export interface Carro {
  id: string; nome: string; classe: Classe; rank: number; estrelas: number; atributos: Atributos;
  imagem: string; foto: string;
  rankInicial: number; rankMax: number; pecasTotal: number; chave: boolean; nivel: string; novo: boolean; fonte: string; evolucao?: Evolucao;
}
export interface Noticia { id: string; titulo: string; resumo: string; fonte: string; url: string; data: string; categoria: Categoria; foto?: string }
/* Metas e lembretes eram do Planner, que saiu. As lojas continuam no banco, sem uso. */
export interface Meta { id: string; titulo: string; atual: number; total: number; tipo: TipoMeta }
export interface Lembrete { id: string; texto: string; quando: string; feito: boolean }

export interface Temporada { id: 'temporada'; nome: string; inicio: string; fim: string }
export interface Notas { id: 'notas'; texto: string }
export interface Sync { id: 'sync'; gerado: string; base: Partial<Record<Loja, Record<string, Registro>>> }
/* Aviso esperando ser mostrado (mudança em item de interesse, notícia nova de categoria escolhida) */
export interface Novidade { chave: string; titulo: string; corpo: string; destino: string }
export interface Avisos { id: 'avisos'; ativo: boolean; enviados: string[]; fila: Novidade[] }
/* O que o dono marcou. Eventos, carros e notícias guardam os ids; categorias são as que geram aviso; `tenho` são os carros que ele tem. */
export interface Interesses { id: 'interesses'; eventos: string[]; carros: string[]; noticias: string[]; categorias: string[]; tenho: string[] }
/* Temporadas já vistas (nome e datas), para o histórico; o site só publica a atual */
export interface Temporadas { id: 'temporadas'; lista: { nome: string; inicio: string; fim: string }[] }
/* Música de fundo: se o dono quer ouvir e em que volume (0 a 1) */
export interface Musica { id: 'musica'; ativa: boolean; volume: number }
/* Estado do backup na nuvem: o que foi enviado por último (para saber o que mudou) e quando a nuvem foi atualizada */
export interface Nuvem { id: 'nuvem'; enviado: string; visto: string }
export type Config = Temporada | Notas | Sync | Avisos | Interesses | Musica | Nuvem | Temporadas;

export interface Banco {
  eventos: Evento[]; carros: Carro[]; noticias: Noticia[]; metas: Meta[]; lembretes: Lembrete[]; config: Config[];
}
export type Loja = keyof Banco;
export type Registro = Banco[Loja][number];
