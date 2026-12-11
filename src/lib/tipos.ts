export type TipoEvento = 'gp' | 'hunt' | 'spot' | 'star' | 'club' | 'esp' | 'tle';
export type TipoMeta = TipoEvento | 'outro';
export type Categoria = 'Atualizações' | 'Eventos' | 'Carros' | 'Comunidade' | 'Guias';
export type Classe = 'D' | 'C' | 'B' | 'A' | 'S' | '?';

export interface Evento { id: string; nome: string; tipo: TipoEvento; inicio: string; fim: string; notas: string; imagem: string; foto: string }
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
  tenho: boolean; pecas: string; imagem: string; foto: string;
  rankInicial: number; rankMax: number; pecasTotal: number; chave: boolean; nivel: string; novo: boolean; fonte: string; evolucao?: Evolucao;
}
export interface Noticia { id: string; titulo: string; resumo: string; fonte: string; url: string; data: string; categoria: Categoria; salva: boolean; foto?: string }
export interface Meta { id: string; titulo: string; atual: number; total: number; tipo: TipoMeta }
export interface Lembrete { id: string; texto: string; quando: string; feito: boolean }

export interface Temporada { id: 'temporada'; nome: string; inicio: string; fim: string }
export interface Notas { id: 'notas'; texto: string }
export interface Sync { id: 'sync'; gerado: string; base: Partial<Record<Loja, Record<string, Registro>>> }
export interface Avisos { id: 'avisos'; ativo: boolean; enviados: string[] }
export type Config = Temporada | Notas | Sync | Avisos;

export interface Banco {
  eventos: Evento[]; carros: Carro[]; noticias: Noticia[]; metas: Meta[]; lembretes: Lembrete[]; config: Config[];
}
export type Loja = keyof Banco;
export type Registro = Banco[Loja][number];
