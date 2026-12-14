/* Interesses do dono: eventos, carros e notícias marcados, e as categorias de notícia que geram aviso */
import { config, pegar, salvar } from './dados';
import type { Banco, Interesses } from './tipos';

export type TipoInteresse = 'eventos' | 'carros' | 'noticias';

const VAZIO: Interesses = { id: 'interesses', eventos: [], carros: [], noticias: [], categorias: [], tenho: [] };

export const interesses = (banco: Banco = pegar()): Interesses => config('interesses', banco) ?? VAZIO;
export const marcado = (tipo: TipoInteresse, id: string, banco?: Banco) => interesses(banco)[tipo].includes(id);

/* Carros que o dono tem (na garagem do jogo) */
export const tenho = (id: string, banco?: Banco) => interesses(banco).tenho.includes(id);

const trocar = (lista: string[], item: string) => lista.includes(item) ? lista.filter(x => x !== item) : [...lista, item];

export const alternarInteresse = (tipo: TipoInteresse, id: string) => {
  const atual = interesses();
  return salvar('config', { ...atual, [tipo]: trocar(atual[tipo], id) });
};

export const alternarTenho = (id: string) => {
  const atual = interesses();
  return salvar('config', { ...atual, tenho: trocar(atual.tenho, id) });
};

export const alternarCategoria = (categoria: string) => {
  const atual = interesses();
  return salvar('config', { ...atual, categorias: trocar(atual.categorias, categoria) });
};
