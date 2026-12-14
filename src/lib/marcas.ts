/* Marca (fabricante) de cada carro, lida do próprio nome: a wiki não traz um campo de marca.
   Nada é inventado: o que não está na lista abaixo usa a primeira palavra do nome. */
import type { Carro } from './tipos';

/* Marcas cujo nome tem mais de uma palavra, ou que aparecem com grafias diferentes. [começo do nome, marca] */
const COMPOSTAS: readonly [string, string][] = [
  ['aston martin', 'Aston Martin'], ['alfa romeo', 'Alfa Romeo'], ['de tomaso', 'De Tomaso'], ['art machines', 'Art Machines'],
  ['team fordzilla', 'Fordzilla'], ['automobili pininfarina', 'Pininfarina'], ['pininfarina', 'Pininfarina'],
  ['w motors', 'W Motors'], ['vanda electrics', 'Vanda Electrics'], ['exotic rides', 'Exotic Rides'],
  ['faraday future', 'Faraday Future'], ['ferrante design', 'Ferrante Design'], ['torino design', 'Torino Design'],
  ['inferno automobili', 'Inferno'], ['ats automobili', 'ATS'], ['formula e', 'Formula E'], ['fv frangivento', 'FV Frangivento'],
  ['vision 1789', 'Vision 1789'], ['gt by citroen', 'Citroën'], ['2015 gta spano', 'GTA Spano'], ['kepler motion', 'Kepler'],
  ['mercedes-amg', 'Mercedes'], ['mercedes-benz', 'Mercedes'], ['land rover', 'Land Rover'], ['rolls-royce', 'Rolls-Royce'],
];

/* Cores de monograma das marcas mais conhecidas (só enfeite; não são logos) */
const CORES: Record<string, string> = {
  ferrari: '#d40000', lamborghini: '#e6b800', porsche: '#9c1c2b', mclaren: '#ff7a00', bugatti: '#1d4ed8', koenigsegg: '#d97706',
  pagani: '#6b7280', 'aston-martin': '#0d6b50', bmw: '#1c69d4', mercedes: '#7d8794', audi: '#bb0a30', ford: '#1556a8',
  chevrolet: '#c9a227', dodge: '#b3141d', nissan: '#c3002f', toyota: '#eb0a1e', honda: '#cc0000', mazda: '#7a1f3d',
  lotus: '#2f6b2f', jaguar: '#1f6f78', bentley: '#1f5c3a', maserati: '#1e40af', rimac: '#00a3b4', ssc: '#b91c1c',
  zenvo: '#c8102e', hennessey: '#1e3a8a', lexus: '#6b7280', peugeot: '#1d4ed8', renault: '#e5b800', ds: '#8b5cf6',
  mitsubishi: '#d6001c', acura: '#7f1d1d', hyundai: '#1e3a5f', volkswagen: '#1d4ed8', infiniti: '#5b6573', ktm: '#ff6600',
};

const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export const slugDaMarca = (marca: string) => semAcento(marca).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const PREFIXOS_DE_LINHA = /^lego technic\s+/i;

export function marcaDe(nome: string): string {
  const base = nome.replace(PREFIXOS_DE_LINHA, '').trim();
  const n = semAcento(base);
  for (const [comeco, marca] of COMPOSTAS) if (n === comeco || n.startsWith(comeco + ' ')) return marca;
  const primeira = base.split(/\s+/)[0] ?? '';
  return primeira || 'Outras';
}

/* Mesma marca com grafias de caixa diferentes ("TRION", "Trion") vira uma só */
export function marcasDe(carros: readonly Carro[]): { marca: string; slug: string; total: number }[] {
  const mapa = new Map<string, { marca: string; slug: string; total: number }>();
  for (const c of carros) {
    const marca = marcaDe(c.nome), slug = slugDaMarca(marca);
    const atual = mapa.get(slug);
    if (!atual) { mapa.set(slug, { marca, slug, total: 1 }); continue; }
    atual.total++;
    if (atual.marca === atual.marca.toUpperCase() && marca !== marca.toUpperCase()) atual.marca = marca; // prefere "Trion" a "TRION"
    
  }
  return [...mapa.values()].sort((a, b) => b.total - a.total || a.marca.localeCompare(b.marca, 'pt-BR'));
}

export function monograma(marca: string): string {
  const palavras = marca.split(/[\s-]+/).filter(Boolean);
  if (palavras.length > 1) return (palavras[0][0] + palavras[1][0]).toUpperCase();
  return marca.length <= 3 ? marca.toUpperCase() : marca.slice(0, 2).toUpperCase();
}

export function corDaMarca(slug: string): string {
  if (CORES[slug]) return CORES[slug];
  const h = [...slug].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 17);
  return `hsl(${h} 55% 42%)`;
}
